import json
import unittest
from pathlib import Path
from unittest.mock import Mock
from test_phase12 import load_functions

class Phase13Tests(unittest.TestCase):
    def test_unverified_fallback_blocked(self):
        check = load_functions("pipeline/shorts/flow.py", {"require_verified_assets"}, {})["require_verified_assets"]
        script = {"scenes": [{"set": "space_station_cabin", "props": []}], "new_objects": [{"name": "space_station_cabin", "fallback": "living_room"}]}
        with self.assertRaisesRegex(RuntimeError, "space_station_cabin"):
            check(script, {"living_room": {"designs": ["v1"], "kind": "set"}})
        check(script, {"space_station_cabin": {"designs": ["v1"]}})

    def test_critical_visual_rejection(self):
        # Extract review with mocked SDK and actual JSON parsing.
        import sys, types, tempfile
        from unittest.mock import patch
        sdk = types.ModuleType("google.genai")
        sdk.types = Mock()
        google = types.ModuleType("google")
        google.genai = sdk
        response = Mock(text=json.dumps({"score": 10, "critical": True, "problems": ["cropped"]}))
        env = load_functions("pipeline/shorts/objgen.py", {"review"}, dict(Path=Path, json=json, gemini=Mock(generate=Mock(return_value=response)), REVIEW_PROMPT="{name}"))
        with tempfile.TemporaryDirectory() as tmp, patch.dict(sys.modules, {"google": google, "google.genai": sdk}):
            png = Path(tmp)/"preview.png"
            png.write_bytes(b"fixture")
            self.assertEqual(env["review"](png, {"name":"scale"})[0], 0)
            response.text = json.dumps({"score": 9, "critical": False, "problems": []})
            self.assertEqual(env["review"](png, {"name":"scale"})[0], 9)
            response.text = json.dumps({"score": 9, "problems": []})
            self.assertEqual(env["review"](png, {"name":"scale"})[0], 0)

if __name__ == "__main__": unittest.main()
