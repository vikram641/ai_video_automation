import json
import unittest
from pathlib import Path
from unittest.mock import patch

from pipeline.shorts import objgen, render, writer


class ObjectGeneration(unittest.TestCase):
    def test_type_error_repair_prompt_spells_out_common_prop_types(self):
        prompt = objgen._prompt(
            "event_horizon_sphere", "prop", "black hole visualization", "short", 1,
            "Type 'number' is not assignable to type 'boolean'; palette.cyan does not exist",
            "export default function Wrong() { return null; }",
        )
        self.assertIn("Kit flags such as metal, flat, and open are booleans, never 0/1", prompt)
        self.assertIn("Replace unknown palette properties with one of the listed keys", prompt)
        self.assertIn("palette keys: white, offWhite", prompt)
        self.assertIn("do not import three, write raw <mesh>/<geometry>/<material> JSX", prompt)
        self.assertIn("8–24 purposeful kit pieces", prompt)

    def test_valid_generated_object_passes_without_visual_score_or_cache(self):
        script = {"new_objects": [{"name": "fresh_object", "kind": "prop"}],
                  "scenes": [{"props": [{"name": "fresh_object"}]}]}
        validation = {"fresh_object": {"ok": ["v1"], "errors": {}, "previews": {"v1": "preview.png"}}}
        with patch.object(objgen, "cfg", return_value={"attempts": 1}), \
                patch.object(objgen.library, "sync", return_value={}), \
                patch.object(objgen.library, "discard"), \
                patch.object(objgen.library, "add_pending", return_value=["v1"]), \
                patch.object(objgen.library, "approve", return_value=["v1"]) as approve, \
                patch.object(objgen, "_write_code", return_value=([("v1.tsx", "code")], "")) as write_code, \
                patch.object(render, "validate_many", return_value=validation):
            result = objgen.ensure_objects(script, Path("work"), notify=False)
            self.assertEqual(result, {"made": ["fresh_object"], "failed": {}})
            approve.assert_called_once_with("fresh_object", ["v1"])

            objgen.ensure_objects(script, Path("work"), notify=False)
            self.assertEqual(write_code.call_count, 2)

    def test_failed_real_preview_still_blocks_generated_object(self):
        script = {"new_objects": [{"name": "fresh_object", "kind": "prop"}],
                  "scenes": [{"props": [{"name": "fresh_object"}]}]}
        validation = {"fresh_object": {"ok": [], "errors": {"v1": "Remotion preview failed"}, "previews": {}}}
        with patch.object(objgen, "cfg", return_value={"attempts": 1}), \
                patch.object(objgen.library, "sync", return_value={}), \
                patch.object(objgen.library, "discard"), \
                patch.object(objgen.library, "add_pending", return_value=["v1"]), \
                patch.object(objgen.library, "approve") as approve, \
                patch.object(objgen, "_write_code", return_value=([("v1.tsx", "code")], "")), \
                patch.object(render, "validate_many", return_value=validation):
            result = objgen.ensure_objects(script, Path("work"), notify=False)
        self.assertIn("fresh_object", result["failed"])
        approve.assert_not_called()

    def test_explainer_writer_renames_existing_library_objects_and_drops_fallback(self):
        long_name = "s" * 40
        lib = {
            long_name: {"kind": "set", "designs": ["v1"]},
            "old_gauge": {"kind": "prop", "designs": ["v1"]},
        }
        source = {
            "new_objects": [{"name": long_name, "kind": "set", "fallback": long_name}],
            "scenes": [{"narration": "A test scene.", "set": long_name,
                        "props": [{"name": "old_gauge"}]}],
            "cast": {},
        }
        with patch("pipeline.shorts.assets.validate_models", return_value={}), \
                patch.object(writer, "presets", return_value={}):
            cleaned = writer._clean(source, lib, fresh=True)

        used = {cleaned["scenes"][0]["set"], cleaned["scenes"][0]["props"][0]["name"]}
        self.assertTrue(all(name not in lib for name in used))
        self.assertEqual({o["name"] for o in cleaned["new_objects"]}, used)
        self.assertTrue(all(o["fallback"] is None for o in cleaned["new_objects"]))

    def test_scenes_cannot_reuse_assets_from_before_render(self):
        from tests.test_phase12 import load_functions

        require_fresh = load_functions("pipeline/shorts/flow.py", {"require_fresh_objects"}, {})["require_fresh_objects"]
        script = {"scenes": [{"set": "old_station", "props": [{"name": "old_gauge"}]}]}
        with self.assertRaisesRegex(RuntimeError, "old_gauge, old_station"):
            require_fresh(script, {"old_station", "old_gauge"})

    def test_explainer_asset_resolution_does_not_apply_fallbacks(self):
        from tests.test_phase12 import load_functions

        substitute = load_functions("pipeline/shorts/render.py", {"substitute"}, {"json": json})["substitute"]
        require_verified = load_functions(
            "pipeline/shorts/flow.py", {"require_verified_assets"}, {}
        )["require_verified_assets"]
        script = {
            "new_objects": [{"name": "fresh_station", "kind": "set", "fallback": "old_station"}],
            "scenes": [{"set": "fresh_station", "props": []}],
        }
        resolved, notes = substitute(
            script, {"old_station": {"kind": "set", "designs": ["v1"]}}, allow_fallback=False
        )
        self.assertEqual(resolved["scenes"][0]["set"], "fresh_station")
        self.assertEqual(notes, [])
        with self.assertRaisesRegex(RuntimeError, "fresh_station"):
            require_verified(resolved, {"old_station": {"kind": "set", "designs": ["v1"]}})
