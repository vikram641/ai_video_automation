import unittest
from unittest.mock import patch
from pathlib import Path
from pipeline.shorts import objgen, render

class ObjectQA(unittest.TestCase):
    def test_review_unavailable(self):
        self.assertEqual(objgen.review(Path('/nonexistent-preview.png'), {'name':'x'})[0], 0)

    def test_final_attempt_rejects_low_score(self):
        script = {'new_objects':[{'name':'x','kind':'prop'}], 'scenes':[{'props':[{'name':'x'}]}]}
        with patch.object(objgen, 'cfg', return_value={'attempts':1}), patch.object(objgen.library,'sync',return_value={}), patch.object(objgen.library,'discard'), patch.object(objgen.library,'add_pending',return_value=['v1']), patch.object(objgen.library,'approve') as approve, patch.object(objgen,'_write_code',return_value=([('v1.tsx','code')],'')), patch.object(render,'validate_many',return_value={'x':{'ok':['v1'],'errors':{},'previews':{'v1':'preview.png'}}}), patch.object(objgen,'review',return_value=(2,[])):
            result = objgen.ensure_objects(script,Path('/tmp/qa'),notify=False)
            self.assertIn('x',result['failed'])
            approve.assert_not_called()

    def test_missing_preview_rejected(self):
        script = {'new_objects':[{'name':'x','kind':'prop'}], 'scenes':[{'props':[{'name':'x'}]}]}
        with patch.object(objgen, 'cfg', return_value={'attempts':1}), patch.object(objgen.library,'sync',return_value={}), patch.object(objgen.library,'discard'), patch.object(objgen.library,'add_pending',return_value=['v1']), patch.object(objgen.library,'approve') as approve, patch.object(objgen,'_write_code',return_value=([('v1.tsx','code')],'')), patch.object(render,'validate_many',return_value={'x':{'ok':['v1'],'errors':{},'previews':{}}}):
            self.assertIn('x',objgen.ensure_objects(script,Path('/tmp/qa'),notify=False)['failed'])
            approve.assert_not_called()
