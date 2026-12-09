import unittest
from pipeline.shorts.runtime import settings

class RuntimeTests(unittest.TestCase):
    def test_profiles(self):
        self.assertEqual(settings({}, {}), (1, 5400))
        self.assertEqual(settings({}, {'GITHUB_ACTIONS':'true'}), (2, 5400))
    def test_override(self):
        self.assertEqual(settings({}, {'SHORTS_CONCURRENCY':'3','SHORTS_RENDER_TIMEOUT':'120'}), (3,120))
    def test_invalid(self):
        for env in ({'SHORTS_PROFILE':'bad'}, {'SHORTS_CONCURRENCY':'0'}, {'SHORTS_RENDER_TIMEOUT':'1'}):
            with self.assertRaises(ValueError): settings({},env)
