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

    def test_preview_frames_within_composition(self):
        import ast
        import re
        root = Path(__file__).resolve().parents[1]
        composition = (root / "video3d/src/Root.tsx").read_text(encoding="utf-8")
        duration = int(re.search(r'id="ObjectPreview"[\s\S]*?durationInFrames=\{(\d+)\}', composition).group(1))
        tree = ast.parse((root / "pipeline/shorts/render.py").read_text(encoding="utf-8"))
        schedules = [ast.literal_eval(n.iter) for n in ast.walk(tree) if isinstance(n, ast.For) and isinstance(n.target, ast.Tuple) and [getattr(t, "id", None) for t in n.target.elts] == ["angle", "frame"]]
        self.assertEqual(schedules, [( ("front", 36), ("three-quarter", 54), ("side", 12) )])
        for _, frame in schedules[0]:
            self.assertTrue(0 <= frame < duration)
        workflow = (root / ".github/workflows/phase12-tests.yml").read_text(encoding="utf-8")
        self.assertIn('--frame="$frame"', workflow)
        for frame in re.findall(r'\bframe=(\d+)', workflow):
            self.assertTrue(0 <= int(frame) < duration)
