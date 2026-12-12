"""Task-based text routing; preserve Gemini's native tools and multimodal calls."""
from types import SimpleNamespace
import json
import logging
import os
import time
import requests
from ..shorts.story_quality import unwrap_json
from .. import gemini
from ..config import CFG

log = logging.getLogger(__name__)


def _chat(contents, config, model, key_name, endpoint):
    key = os.environ.get(key_name, '').strip()
    if not key:
        raise RuntimeError(key_name + ' missing')
    payload = {'model': model, 'messages': [{'role': 'user', 'content': contents}]}
    temperature = getattr(config, 'temperature', None)
    if temperature is not None:
        payload['temperature'] = temperature
    if getattr(config, 'response_mime_type', None) == 'application/json':
        payload['response_format'] = {'type': 'json_object'}
    response = requests.post(endpoint,
                             headers={'Authorization': 'Bearer ' + key}, json=payload, timeout=(10, 90))
    if not response.ok:
        raise RuntimeError(f'LLM HTTP {response.status_code}')
    data = response.json()
    choice = data['choices'][0]
    text = choice['message'].get('content')
    if choice.get('finish_reason') in ('length', 'content_filter', 'error') or not isinstance(text, str) or not text.strip():
        raise ValueError('Incomplete or empty model response')
    if getattr(config, 'response_mime_type', None) == 'application/json':
        text = unwrap_json(text)
        json.loads(text)
    return SimpleNamespace(text=text)


def _openrouter(contents, config, model):
    return _chat(contents, config, model, 'OPENROUTER_API_KEY', 'https://openrouter.ai/api/v1/chat/completions')


def _grok(contents, config, model):
    return _chat(contents, config, model, 'XAI_API_KEY', 'https://api.x.ai/v1/chat/completions')


def generate(task, contents, config, validate=None, quota=''):
    settings = CFG.get('llm') or {}
    route = (settings.get('routes') or {}).get(task) or {}
    # Native search and image requests cannot be silently converted into text requests.
    if (not settings.get('enabled') or route.get('provider') not in ('openrouter', 'grok')
            or not isinstance(contents, str) or getattr(config, 'tools', None)):
        return gemini.generate(contents, config, validate=validate, quota=quota)
    model = os.environ.get(route.get('model_env', ''), '').strip() or route.get('model', '')
    if route.get('provider') == 'grok':
        if os.environ.get('XAI_ALLOW_PAID', '').lower() in ('1', 'true') and model and os.environ.get('XAI_API_KEY', '').strip():
            try:
                result = _grok(contents, config, model)
                if validate:
                    validate(result.text)
                print(f'[LLM SUCCESS] task={task} provider=grok model={model}', flush=True)
                return result
            except Exception as exc:
                log.warning('Grok fallback task=%s error=%s', task, type(exc).__name__)
        return gemini.generate(contents, config, validate=validate, quota=quota)
    # Avoid accidental paid model selection; free router or explicit :free models only.
    if model and (model.endswith(':free') or model == 'openrouter/free' or settings.get('allow_paid', False)):
        try:
            started = time.monotonic()
            result = _openrouter(contents, config, model)
            if validate:
                validate(result.text)
            print(f"[LLM SUCCESS] task={task} "
                  f"provider=openrouter model={model} seconds={time.monotonic()-started:.1f}",
                  flush=True
                 )
            return result
        except Exception as exc:
            print(f'[LLM FALLBACK] task={task} provider=openrouter error={type(exc).__name__}: ' + str(exc).replace(os.environ.get('OPENROUTER_API_KEY') or '\x00', '[REDACTED]')[:300], flush=True)
    else:
        log.warning('LLM task=%s no permitted OpenRouter model; Gemini fallback', task)
    return gemini.generate(contents, config, validate=validate, quota=quota)
