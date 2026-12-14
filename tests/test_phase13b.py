import unittest
from pathlib import Path

class Phase13BTests(unittest.TestCase):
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
