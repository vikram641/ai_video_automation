import json
import unittest
from unittest.mock import Mock, patch
from types import SimpleNamespace
from pipeline.shorts import story_quality as q
from pipeline.llm import router

GOOD = json.dumps({'scores': dict.fromkeys(q.DIMENSIONS, 9), 'issues': [], 'unsupported_claims': []})

class CriticReliability(unittest.TestCase):
    def test_fenced(self):
        self.assertTrue(q.parse_review('```json\n'+GOOD+'\n```', 8)['passed'])
    def test_retry_same_draft(self):
        draft = Mock(return_value={'draft': 1})
        candidate, report = q.editorial_loop(draft, Mock(side_effect=['{}', GOOD]), lambda _: [])
        draft.assert_called_once()
        self.assertTrue(report['passed'])
    def test_fail_closed(self):
        with self.assertRaises(RuntimeError):
            q.editorial_loop(Mock(return_value={}), Mock(return_value='{}'), lambda _: [])
    def test_router_schema_fallback(self):
        cfg = {'llm': {'enabled': True, 'routes': {'script_critic': {'provider': 'openrouter', 'model': 'openrouter/free'}}}}
        with patch.object(router, 'CFG', cfg), patch.object(router, '_openrouter', return_value=SimpleNamespace(text='{}')), patch.object(router.gemini, 'generate', return_value=SimpleNamespace(text=GOOD)) as fallback:
            result = router.generate('script_critic', 'prompt', SimpleNamespace(), validate=lambda t: q.parse_review(t, 8))
            fallback.assert_called_once()
            self.assertTrue(q.parse_review(result.text, 8)['passed'])
