import unittest
from unittest.mock import patch, Mock
from types import SimpleNamespace
from pipeline.llm import router

class RouterTests(unittest.TestCase):
    def setUp(self):
        self.cfg = {'llm': {'enabled': True, 'routes': {'script': {'provider': 'openrouter', 'model': 'openrouter/free'}}}}
        self.config = SimpleNamespace(temperature=.5, response_mime_type='application/json')

    def test_success(self):
        with patch.object(router, 'CFG', self.cfg), patch.object(router, '_openrouter', return_value=SimpleNamespace(text='{}')) as call:
            self.assertEqual(router.generate('script', 'prompt', self.config).text, '{}')
            call.assert_called_once()

    def test_validation_fallback(self):
        with patch.object(router, 'CFG', self.cfg), patch.object(router, '_openrouter', return_value=SimpleNamespace(text='bad')), patch.object(router.gemini, 'generate', return_value='fallback') as fallback:
            self.assertEqual(router.generate('script', 'prompt', self.config, validate=lambda t: int(t)), 'fallback')
            fallback.assert_called_once()

    def test_native_tools(self):
        self.config.tools = ['search']
        with patch.object(router, 'CFG', self.cfg), patch.object(router, '_openrouter') as call, patch.object(router.gemini, 'generate', return_value='native'):
            self.assertEqual(router.generate('script', 'prompt', self.config), 'native')
            call.assert_not_called()

    def test_paid_model_blocked(self):
        self.cfg['llm']['routes']['script']['model'] = 'vendor/paid'
        with patch.object(router, 'CFG', self.cfg), patch.object(router, '_openrouter') as call, patch.object(router.gemini, 'generate', return_value='native'):
            self.assertEqual(router.generate('script', 'prompt', self.config), 'native')
            call.assert_not_called()

    def test_http_payload(self):
        response = Mock(ok=True)
        response.json.return_value = {'choices': [{'message': {'content': '{}'}, 'finish_reason': 'stop'}]}
        with patch.dict(router.os.environ, {'OPENROUTER_API_KEY': 'test'}), patch.object(router.requests, 'post', return_value=response) as post:
            self.assertEqual(router._openrouter('prompt', self.config, 'openrouter/free').text, '{}')
            self.assertEqual(post.call_args.kwargs['json']['response_format'], {'type':'json_object'})

    def test_grok_opt_in(self):
        self.cfg['llm']['routes']['script'] = {'provider': 'grok', 'model_env': 'XAI_MODEL'}
        env = {'XAI_API_KEY': 'test', 'XAI_MODEL': 'test-model', 'XAI_ALLOW_PAID': 'true'}
        with patch.dict(router.os.environ, env), patch.object(router, 'CFG', self.cfg), patch.object(router, '_grok', return_value=SimpleNamespace(text='{}')) as call:
            self.assertEqual(router.generate('script', 'prompt', self.config).text, '{}')
            call.assert_called_once()

    def test_grok_disabled_or_failed(self):
        self.cfg['llm']['routes']['script'] = {'provider': 'grok', 'model': 'test-model'}
        with patch.object(router, 'CFG', self.cfg), patch.object(router, '_grok', side_effect=RuntimeError('failed')) as call, patch.object(router.gemini, 'generate', return_value='fallback'):
            with patch.dict(router.os.environ, {'XAI_ALLOW_PAID': 'false', 'XAI_API_KEY': 'test'}):
                self.assertEqual(router.generate('script', 'prompt', self.config), 'fallback')
                call.assert_not_called()
            with patch.dict(router.os.environ, {'XAI_ALLOW_PAID': 'true', 'XAI_API_KEY': 'test'}):
                self.assertEqual(router.generate('script', 'prompt', self.config), 'fallback')
                call.assert_called_once()
