import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from pipeline import gemini


class GeminiBudgetTests(unittest.TestCase):
    def test_object_generation_has_a_reserved_lane_between_general_and_final_qa(self):
        with tempfile.TemporaryDirectory() as tmp, \
                patch.object(gemini, "_budget_path", Path(tmp) / "budget.json"), \
                patch.dict(gemini.os.environ, {
                    "GEMINI_DAILY_BUDGET": "55",
                    "GEMINI_OBJECT_GEN_RESERVE": "15",
                    "GEMINI_FINAL_QA_RESERVE": "10",
                }):
            with contextlib.redirect_stdout(io.StringIO()):
                for _ in range(30):
                    gemini.reserve_request()
                with self.assertRaisesRegex(RuntimeError, r"30/30, general"):
                    gemini.reserve_request()

                for _ in range(15):
                    gemini.reserve_request("object_generation")
                with self.assertRaisesRegex(RuntimeError, r"45/45, object_generation"):
                    gemini.reserve_request("object_generation")

                for _ in range(10):
                    gemini.reserve_request("final_qa")
                with self.assertRaisesRegex(RuntimeError, r"55/55, final_qa"):
                    gemini.reserve_request("final_qa")

            data = json.loads((Path(tmp) / "budget.json").read_text(encoding="utf-8"))
            self.assertEqual(data["used"], 55)
            self.assertEqual(data["by_purpose"], {
                "general": 30,
                "object_generation": 15,
                "final_qa": 10,
            })


if __name__ == "__main__":
    unittest.main()
