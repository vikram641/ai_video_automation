import json
import unittest
from pipeline.shorts.scene_plan import apply_direction, normalize_words, scene_frames

class Phase2B(unittest.TestCase):
    def test_direction(self):
        script = {'scenes':[{'id':1,'narration':'Orbit'}]}
        row = dict(id=1, camera='wide', mood='space', visual_objective='Show orbit', claim='Free fall', evidence_quote='continuous free fall', source_url='https://example.org')
        args = (script, json.dumps({'scenes':[row]}), 'continuous free fall', ['https://example.org'], ['wide'], ['space'])
        apply_direction(*args)
        self.assertEqual(script['scenes'][0]['camera'],'wide')
        row['evidence_quote']='invented'
        with self.assertRaises(ValueError):
            apply_direction(script,json.dumps({'scenes':[row]}),*args[2:])

    def test_direction_accepts_scene_array(self):
        script = {'scenes':[{'id':1,'narration':'Orbit'}]}
        row = dict(id=1, camera='wide', mood='space', visual_objective='Show orbit',
                   claim='', evidence_quote='', source_url='')
        apply_direction(script, json.dumps([row]), '', [], ['wide'], ['space'])
        self.assertEqual(script['scenes'][0]['direction']['visual_objective'], 'Show orbit')
    def test_timeline(self):
        scenes=[{'id':i} for i in range(3)]
        words=[{'scene':i,'start':i*.01} for i in range(3)]
        frames=scene_frames(scenes,words,1,30,.7)
        self.assertEqual(frames,[(0,1),(1,2),(2,51)])
    def test_missing(self):
        with self.assertRaises(ValueError):
            scene_frames([{'id':1}],[],1,30,.7)
    def test_normalize(self):
        words=normalize_words([{'start':-.1,'end':.7},{'start':.4,'end':2}],1)
        self.assertEqual(words,[{'start':0,'end':.7},{'start':.7,'end':1}])
    def test_nonfinite(self):
        with self.assertRaises(ValueError):
            normalize_words([{'start':float('nan'),'end':1}],1)
