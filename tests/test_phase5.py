import unittest
from pipeline.shorts.video_qa import parse_review, failures, repair
class GateTests(unittest.TestCase):
    def test_invalid(self):
        with self.assertRaises(ValueError): parse_review('{"score":true}')
    def test_critical(self):
        self.assertEqual(len(failures([{'score':10,'critical':True}])),1)
    def test_threshold(self):
        self.assertEqual(failures([{'score':8,'critical':False}]),[])
    def test_repair(self):
        p={'scenes':[{'id':1,'camera':'close_up'},{'id':2,'camera':'static'}]}
        self.assertTrue(repair(p,[{'id':1,'repair':'wide'}]))
        self.assertEqual(p['scenes'][1]['camera'],'static')
        self.assertFalse(repair(p,[{'id':1,'repair':'wide'}]))
