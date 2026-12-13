import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
from pipeline.shorts import story_quality as q, flow, video_qa

def review(claims=()):
    return json.dumps(dict(scores=dict.fromkeys(q.DIMENSIONS, 9), issues=[], unsupported_claims=list(claims)))

class Stability(unittest.TestCase):
    def test_old_script_checkpoint_is_invalidated(self):
        state = {'script_checkpoint': {'key': {'version': 1}, 'research': 'mixed', 'draft': {'title': 'old'}}}
        pending = flow.checkpoint_for(state, {'version': flow.SCRIPT_CHECKPOINT_VERSION})
        self.assertEqual(pending, {'key': {'version': flow.SCRIPT_CHECKPOINT_VERSION}})
        pending['research'] = 'fresh'
        self.assertIs(flow.checkpoint_for(state, {'version': flow.SCRIPT_CHECKPOINT_VERSION}), pending)

    def test_targeted_repair(self):
        draft = Mock(return_value={'original': True})
        repair = Mock(return_value={'corrected': True})
        result, _ = q.editorial_loop(draft, Mock(side_effect=[review(['unsupported']), review()]), lambda _: [], repair=repair)
        draft.assert_called_once()
        self.assertEqual(repair.call_args.args[0], {'original': True})
        self.assertEqual(result, {'corrected': True})
    def test_resume(self):
        draft, checkpoint = Mock(), Mock()
        q.editorial_loop(draft, Mock(return_value=review()), lambda _: [], initial={'saved':1}, checkpoint=checkpoint)
        draft.assert_not_called()
        checkpoint.assert_called_once_with({'saved':1})
    def test_bad_draft(self):
        draft = Mock(side_effect=[ValueError('bad JSON'), {'ok':1}])
        q.editorial_loop(draft, Mock(return_value=review()), lambda _: [])
        self.assertEqual(draft.call_count, 2)
    def test_repair_still_rejected(self):
        with self.assertRaises(RuntimeError):
            q.editorial_loop(Mock(return_value={}), Mock(return_value=review(['unsupported'])), lambda _: [], repair=Mock(return_value={}))
    def test_atomic_state(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/'state.json'
            flow._write(path, {'old':1})
            with self.assertRaises(TypeError):
                flow._write(path, {'bad':object()})
            self.assertEqual(flow._read(path, {}), {'old':1})
            self.assertEqual(list(Path(tmp).iterdir()), [path])
    def test_visual_fence(self):
        self.assertEqual(video_qa.parse_review('```json\n{"score":9,"critical":false,"problems":[],"repair":"none"}\n```')['score'],9)
    def test_visual_array(self):
        with self.assertRaises(ValueError): video_qa.parse_review('[]')

    def test_custom_topic_replaces_old_script(self):
        d = flow.today().isoformat()
        t = {'topic':'Orbit', 'days':{d:{'status':'scripted','requested_topic':'History'}}, 'pending_redo':'old'}
        with patch.object(flow,'enabled',return_value=True), patch.object(flow,'load_tick',return_value=t), patch.object(flow,'save_tick'), patch.object(flow,'load_run',return_value={'renders':{d:{'status':'sent'}}}), patch.object(flow,'save_run'), patch.object(flow.tg,'send'):
            self.assertTrue(flow.handle_message({'text':'/short'}))
        self.assertNotIn(d,t['days'])
        self.assertEqual(t['topic'],'Orbit')
        self.assertNotIn('pending_redo',t)

    def test_pending_render_not_replaced(self):
        d = flow.today().isoformat()
        t = {'topic':'Orbit','days':{d:{'status':'render_requested'}}}
        with patch.object(flow,'enabled',return_value=True), patch.object(flow,'load_tick',return_value=t), patch.object(flow,'save_tick'), patch.object(flow.tg,'send'):
            flow.handle_message({'text':'/short'})
        self.assertEqual(t['days'][d]['status'],'render_requested')
