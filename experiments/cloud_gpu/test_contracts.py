import unittest
from experiments.cloud_gpu.cinema import Scene, build_prompts
from experiments.cloud_gpu.voice import chunks
from experiments.cloud_gpu.policy import Budget
from experiments.cloud_gpu.references import digest, verified_reference
from pathlib import Path
import tempfile
import json
import time

class CloudContracts(unittest.TestCase):
    def test_camera(self):
        self.assertIn("24mm",build_prompts(Scene("Roy","street","walks",camera="wide"))["image_prompt"])
    def test_bad_camera(self):
        with self.assertRaises(ValueError):
            build_prompts(Scene("Roy","street","walks",camera="unknown"))
    def test_chunks(self):
        s=" ".join(["hello"]*100)
        self.assertEqual(" ".join(chunks(s)),s)
        self.assertTrue(all(len(x)<=100 for x in chunks(s)))
    def test_budget(self):
        with self.assertRaises(RuntimeError):
            Budget(1,time.monotonic()-2).check()
    def test_unapproved(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"image.png"
            p.write_bytes(b"test")
            m=Path(d)/"approval.json"
            m.write_text(json.dumps({"approved":False,"sha256":digest(p)}))
            with self.assertRaises(ValueError):
                verified_reference(p,m)
if __name__=="__main__":
    unittest.main()
