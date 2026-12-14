import ast
import hashlib
import json
import os
import re
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[1]

def load_functions(path, names, env):
    tree = ast.parse((ROOT / path).read_text(encoding="utf-8"))
    tree.body = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names]
    exec(compile(tree, path, "exec"), env)
    return env

class Phase12Tests(unittest.TestCase):
    def test_cache_roundtrip(self):
        lib = Mock()
        lib.check_code.return_value = []
        lib.add_pending.return_value = True
        env = load_functions("pipeline/shorts/objgen.py", {"_cache_path", "_save_cached", "_restore_cached"},
                             dict(Path=Path, hashlib=hashlib, json=json, os=os, re=re, cfg=lambda: {}, library=lib))
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {"SHORTS_OBJECT_CACHE": tmp}):
            obj = {"name": "earth", "kind": "prop", "description": "blue globe"}
            files = [("v1.tsx", "export default function Earth() {}")]
            self.assertFalse(env["_restore_cached"](obj))
            env["_save_cached"](obj, files)
            self.assertTrue(env["_restore_cached"](obj))
            lib.add_pending.assert_called_once_with("earth", [list(files[0])], replace=True)
            self.assertFalse(env["_restore_cached"]({**obj, "description": "red globe"}))
            lib.check_code.return_value = ["invalid"]
            self.assertFalse(env["_restore_cached"](obj))

    def test_substitution_does_not_mutate_input(self):
        env = load_functions("pipeline/shorts/render.py", {"substitute"}, dict(json=json))
        script = {"new_objects": [{"name": "a", "fallback": "b"}], "scenes": [{"set": None, "props": [{"name": "a"}]}]}
        result, notes = env["substitute"](script, {"b": {"kind": "prop", "designs": ["v1"]}})
        self.assertEqual(result["scenes"][0]["props"][0]["name"], "b")
        self.assertEqual(script["scenes"][0]["props"][0]["name"], "a")
        self.assertTrue(notes)

    def test_closed_client_retries(self):
        first, second = Mock(), Mock()
        first.models.generate_content.side_effect = RuntimeError("Cannot send a request, as the client has been closed.")
        response = Mock()
        second.models.generate_content.return_value = response
        env = load_functions("pipeline/gemini.py", {"generate"}, dict(
            models=lambda quota: ["test"], client=Mock(side_effect=[first, second]), _client=first,
            reserve_request=lambda purpose: None))
        self.assertIs(env["generate"]("prompt", {}), response)
        self.assertIsNone(env["_client"])

    def test_render_failure_persists_retry(self):
        state = {"validations": {}, "renders": {}}
        lib = Mock()
        lib.pending.return_value = []
        saved = []
        import copy, time, traceback
        env = load_functions("pipeline/shorts/flow.py", {"run_all"}, dict(
            load_tick=lambda: {"days": {"test": {"status": "render_requested"}}},
            load_run=lambda: state, WORK_DIR=Path("."), library=lib, time=time, traceback=traceback,
            tg=Mock(esc=str), save_run=lambda r: saved.append(copy.deepcopy(r)),
            render_day=Mock(side_effect=RuntimeError("broken"))))
        with self.assertRaisesRegex(RuntimeError, "Short render failed"):
            env["run_all"]()
        self.assertEqual(saved[-1]["renders"]["test"]["status"], "retry")

if __name__ == "__main__":
    unittest.main()
