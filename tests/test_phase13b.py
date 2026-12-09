import unittest
from pathlib import Path
from unittest.mock import Mock
from test_phase12 import load_functions

class Phase13BTests(unittest.TestCase):
    def test_all_views_required(self):
        review = Mock(return_value=(9, []))
        f = load_functions("pipeline/shorts/objgen.py", {"review_views"}, {"Path": Path, "review": review})["review_views"]
        self.assertEqual(f(["a"], {})[0], 0)
        review.assert_not_called()
        self.assertEqual(f(["a", "b", "c"], {})[0], 9)
        self.assertEqual(review.call_count, 3)
    def test_worst_angle_blocks(self):
        review = Mock(side_effect=[(9, []), (0, ["cropped"]), (10, [])])
        f = load_functions("pipeline/shorts/objgen.py", {"review_views"}, {"Path": Path, "review": review})["review_views"]
        self.assertEqual(f(["a", "b", "c"], {}), (0, ["three-quarter: cropped"]))
