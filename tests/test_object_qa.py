import unittest
from unittest.mock import patch
from pathlib import Path
from types import SimpleNamespace
import json
from pipeline.shorts import objgen, render

class ObjectQA(unittest.TestCase):
    def test_type_error_repair_prompt_spells_out_common_prop_types(self):
        prompt = objgen._prompt(
            'event_horizon_sphere', 'prop', 'black hole visualization', 'short', 1,
            "Type 'number' is not assignable to type 'boolean'; palette.cyan does not exist",
            'export default function Wrong() { return null; }',
        )
        self.assertIn('Kit flags such as metal, flat, and open are booleans, never 0/1', prompt)
        self.assertIn('Replace unknown palette properties with one of the listed keys', prompt)
        self.assertIn('palette keys: white, offWhite', prompt)
        self.assertIn('do not import three, write raw <mesh>/<geometry>/<material> JSX', prompt)
        self.assertIn('8–24 purposeful kit pieces', prompt)

    def test_review_unavailable(self):
        self.assertEqual(objgen.review(Path('/nonexistent-preview.png'), {'name':'x'})[0], 0)

    def test_final_attempt_rejects_low_score(self):
        script = {'new_objects':[{'name':'x','kind':'prop'}], 'scenes':[{'props':[{'name':'x'}]}]}
        validation = {'x': {'ok': ['v1'], 'errors': {}, 'previews': {'v1': 'preview.png'},
                            'views': {'v1': ['front.png', 'three-quarter.png', 'side.png']}}}
        with patch.object(objgen, 'cfg', return_value={'attempts':1}), patch.object(objgen.library,'sync',return_value={}), patch.object(objgen.library,'discard'), patch.object(objgen.library,'add_pending',return_value=['v1']), patch.object(objgen.library,'approve') as approve, patch.object(objgen,'_write_code',return_value=([('v1.tsx','code')],'')), patch.object(render,'validate_many',return_value=validation), patch.object(objgen, 'review_batch', return_value={'x::v1': (2, [])}) as review_batch:
            result = objgen.ensure_objects(script,Path('/tmp/qa'),notify=False)
            self.assertIn('x',result['failed'])
            approve.assert_not_called()
            review_batch.assert_called_once()

    def test_missing_preview_rejected(self):
        script = {'new_objects':[{'name':'x','kind':'prop'}], 'scenes':[{'props':[{'name':'x'}]}]}
        with patch.object(objgen, 'cfg', return_value={'attempts':1}), patch.object(objgen.library,'sync',return_value={}), patch.object(objgen.library,'discard'), patch.object(objgen.library,'add_pending',return_value=['v1']), patch.object(objgen.library,'approve') as approve, patch.object(objgen,'_write_code',return_value=([('v1.tsx','code')],'')), patch.object(render,'validate_many',return_value={'x':{'ok':['v1'],'errors':{},'previews':{}}}):
            self.assertIn('x',objgen.ensure_objects(script,Path('/tmp/qa'),notify=False)['failed'])
            approve.assert_not_called()

    def test_batch_review_returns_per_design_verdicts_and_uses_object_reserve(self):
        payload = {'items': [
            {'id': 'station::v1', 'score': 9, 'critical': False, 'problems': []},
            {'id': 'gauge::v1', 'score': 4, 'critical': True, 'problems': ['missing dial']},
        ]}
        response = SimpleNamespace(text=json.dumps(payload))
        items = {
            'station::v1': (['front.png', 'three-quarter.png', 'side.png'], {'name': 'station', 'kind': 'set'}),
            'gauge::v1': (['front.png', 'three-quarter.png', 'side.png'], {'name': 'gauge', 'kind': 'prop'}),
        }
        with patch.object(Path, 'read_bytes', return_value=b'png'), patch.object(objgen.gemini, 'generate', return_value=response) as generate:
            result = objgen.review_batch(items)
        self.assertEqual(result['station::v1'], (9, []))
        self.assertEqual(result['gauge::v1'], (0, ['missing dial']))
        self.assertEqual(generate.call_args.kwargs['purpose'], 'object_generation')
        generate.assert_called_once()

    def test_batch_review_surfaces_budget_exhaustion(self):
        items = {'station::v1': (['front.png', 'three-quarter.png', 'side.png'],
                                 {'name': 'station', 'kind': 'set'})}
        with patch.object(Path, 'read_bytes', return_value=b'png'), \
                patch.object(objgen.gemini, 'generate', side_effect=RuntimeError('daily budget reached')):
            result = objgen.review_batch(items)
        self.assertIn('daily budget reached', result['station::v1'][1][0])
