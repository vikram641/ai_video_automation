import unittest
from unittest.mock import patch
from pipeline.shorts import render

class Phase3B3(unittest.TestCase):
    def test_identity_survives_scene_reordering(self):
        a = {'who':'alice','expression':'neutral','action':'idle'}
        b = {'who':'bob','expression':'happy','action':'talk'}
        script = {'cast': {'alice': {'body':'#123456','size':'adult'}, 'bob': {'body':'#abcdef','size':'big'}}, 'scenes': [{'id':1,'characters':[a,b]}, {'id':2,'characters':[b,a]}]}
        with patch.object(render,'pick_designs',return_value={}), patch.object(render.scene_plan,'scene_frames',return_value=[(0,30),(30,60)]):
            scenes = render.build_props(script, [], '', 2, None)['scenes']
        first, second = [s['characters'] for s in scenes]
        self.assertEqual(first[0],second[1])
        self.assertEqual(first[1],second[0])
        self.assertNotEqual(first[0]['seed'],first[1]['seed'])
        self.assertEqual(first[0]['look']['size'],'adult')
        self.assertIsNot(first[0]['look'],second[1]['look'])
