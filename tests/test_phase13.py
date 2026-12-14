import json
import unittest
from pathlib import Path
from tests.test_phase12 import load_functions

class Phase13Tests(unittest.TestCase):
    def test_unsubstituted_asset_is_blocked(self):
        check = load_functions("pipeline/shorts/flow.py", {"require_verified_assets"}, {})["require_verified_assets"]
        script = {"scenes": [{"set": "space_station_cabin", "props": []}], "new_objects": [{"name": "space_station_cabin", "fallback": "living_room"}]}
        with self.assertRaisesRegex(RuntimeError, "space_station_cabin"):
            check(script, {"living_room": {"designs": ["v1"], "kind": "set"}})
        check(script, {"space_station_cabin": {"kind": "set", "designs": ["v1"]}})

    def test_verified_fallback_is_applied_before_asset_gate(self):
        substitute = load_functions("pipeline/shorts/render.py", {"substitute"}, dict(json=json))["substitute"]
        check = load_functions("pipeline/shorts/flow.py", {"require_verified_assets"}, {})["require_verified_assets"]
        script = {
            "new_objects": [
                {"name": "deep_space_void", "kind": "set", "fallback": "space"},
                {"name": "event_horizon", "kind": "prop", "fallback": "chart"},
            ],
            "scenes": [{"set": "deep_space_void", "props": [{"name": "event_horizon"}]}],
        }
        lib = {
            "space": {"kind": "set", "designs": ["v1"]},
            "chart": {"kind": "prop", "designs": ["v1"]},
        }

        resolved, notes = substitute(script, lib)

        self.assertEqual(resolved["scenes"][0]["set"], "space")
        self.assertEqual(resolved["scenes"][0]["props"][0]["name"], "chart")
        self.assertTrue(notes)
        check(resolved, lib)

    def test_missing_or_wrong_kind_fallback_degrades_without_blocking(self):
        substitute = load_functions("pipeline/shorts/render.py", {"substitute"}, dict(json=json))["substitute"]
        check = load_functions("pipeline/shorts/flow.py", {"require_verified_assets"}, {})["require_verified_assets"]
        script = {
            "new_objects": [
                {"name": "deep_space_void", "kind": "set", "fallback": "chart"},
                {"name": "event_horizon", "kind": "prop", "fallback": "space"},
            ],
            "scenes": [{"set": "deep_space_void", "props": [{"name": "event_horizon"}]}],
        }
        lib = {
            "space": {"kind": "set", "designs": ["v1"]},
            "chart": {"kind": "prop", "designs": ["v1"]},
        }

        resolved, notes = substitute(script, lib)

        self.assertIsNone(resolved["scenes"][0]["set"])
        self.assertEqual(resolved["scenes"][0]["props"], [])
        self.assertIn("deep_space_void → plain background", notes)
        self.assertIn("event_horizon → (skipped)", notes)
        check(resolved, lib)

if __name__ == "__main__": unittest.main()
