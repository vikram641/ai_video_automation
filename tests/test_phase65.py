import json
import unittest
from pipeline.shorts.story_quality import parse_script

class ScriptSchema(unittest.TestCase):
    def setUp(self):
        self.script = dict(title='Orbit', cast={}, scenes=[], new_objects=[])
    def test_plain(self):
        self.assertEqual(parse_script(json.dumps(self.script)), self.script)
    def test_wrapped(self):
        self.assertEqual(parse_script('```json\n'+json.dumps({'script':[self.script]})+'\n```'), self.script)
    def test_invalid(self):
        for value in ([], [self.script,self.script], None, 'text', {}, {'script':self.script,'other':1}):
            with self.subTest(value=value), self.assertRaises(ValueError):
                parse_script(json.dumps(value))
    def test_wrong_field(self):
        with self.assertRaises(ValueError):
            parse_script(json.dumps(dict(self.script, scenes={})))
