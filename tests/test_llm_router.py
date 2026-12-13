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

    def test_fallback_preserves_budget_purpose(self):
        with patch.object(router, 'CFG', self.cfg), patch.object(router, '_openrouter', side_effect=RuntimeError('offline')), patch.object(router.gemini, 'generate', return_value='fallback') as fallback:
            router.generate('script_critic', 'prompt', self.config, purpose='final_qa')
            self.assertEqual(fallback.call_args.kwargs['purpose'], 'final_qa')

    def test_object_generation_route_fallback_preserves_budget_purpose(self):
        with patch.object(router, 'CFG', self.cfg), patch.object(router, '_openrouter', side_effect=RuntimeError('offline')), patch.object(router.gemini, 'generate', return_value='fallback') as fallback:
            router.generate('object_generation', 'prompt', self.config, purpose='object_generation')
            self.assertEqual(fallback.call_args.kwargs['purpose'], 'object_generation')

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
