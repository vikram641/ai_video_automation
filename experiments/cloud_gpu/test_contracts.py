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
    def test_wangp_settings(self):
        from unittest.mock import patch
        from experiments.cloud_gpu.wan2gp import text_to_video
        with patch("experiments.cloud_gpu.wan2gp.generate") as gen:
            text_to_video("Satellite orbit", "out.mp4", seconds=5)
            settings = gen.call_args.args[0]
            self.assertEqual(settings["video_length"],121)
            self.assertEqual(settings["num_inference_steps"],25)
            self.assertEqual(settings["resolution"],"480x832")
    def test_motion_route(self):
        from unittest.mock import patch
        from experiments.cloud_gpu.motion import generate_scene
        with patch("experiments.cloud_gpu.wan2gp.text_to_video") as gen:
            generate_scene({"motion_engine":"wangp"},{"scene":{},"seconds":5},
                {"image_prompt":"Satellite","motion_prompt":"Orbit"},"out.mp4",None,None,seed=42)
            self.assertIn("Satellite",gen.call_args.args[0])
        with self.assertRaises(ValueError):
            generate_scene({"motion_engine":"wangp"},{"scene":{"character_reference":"ref.png"},"seconds":5},
                {},"out.mp4",None,None,seed=42)
    def test_planner_contract(self):
        from experiments.cloud_gpu.planner import validate
        row={"mode":"motion","seconds":5,"scene":{"subject":"Satellite","environment":"Space","action":"Orbit"}}
        job={"narration":"word "*100,"scenes":[row]*10}
        self.assertEqual(validate(job)["motion_engine"],"wangp")
        with self.assertRaises(ValueError):
            validate(dict(job,scenes=[row]))
    def test_planner_ignores_llm_execution_metadata(self):
        from experiments.cloud_gpu.planner import validate
        scene={"subject":"ISS laboratory module","environment":"low Earth orbit",
               "action":"orbits Earth","camera":"wide establishing shot",
               "movement":"slow camera orbit"}
        # Qwen often supplies descriptive camera/movement and durations as strings.
        job={"narration":"word "*105,
             "scenes":[{"mode":"still","seconds":"4 seconds","scene":scene} for _ in range(10)]}
        out=validate(job)
        self.assertEqual(len(out["scenes"]),12)
        self.assertTrue(all(r["mode"]=="motion" and r["seconds"]==5 for r in out["scenes"]))
        self.assertEqual(out["scenes"][0]["scene"]["camera"],"wide")
        self.assertEqual(out["scenes"][0]["scene"]["movement"],"tracking")
        self.assertEqual(out["scenes"][-1]["scene"]["subject"],"ISS laboratory module")
    def test_planner_does_not_accept_fabricated_reference(self):
        from experiments.cloud_gpu.planner import validate
        scene={"subject":"ISS","environment":"space","action":"orbit",
               "character_reference":"/tmp/not-approved.png"}
        job={"narration":"word "*100,"scenes":[{"scene":scene} for _ in range(10)]}
        with self.assertRaisesRegex(ValueError,"Reference paths"):
            validate(job)
    def test_planner_repairs_word_count_without_regenerating_scenes(self):
        import io
        from unittest.mock import patch
        from experiments.cloud_gpu.planner import plan
        scene={"subject":"ISS laboratory","environment":"orbit",
               "action":"astronaut drifts inside ISS"}
        bad={"narration":"short "*25, "scenes":[{"scene":scene} for _ in range(12)]}
        fixed={"narration":"accurate "*105}
        replies=[{"response":json.dumps(bad)}, {"response":json.dumps(fixed)}]
        def fake_urlopen(request, timeout):
            return io.BytesIO(json.dumps(replies.pop(0)).encode())
        with patch("experiments.cloud_gpu.planner.urllib.request.urlopen", side_effect=fake_urlopen) as urlopen:
            result=plan("Why astronauts float", "ISS is in continuous free fall")
        self.assertEqual(len(result["narration"].split()),105)
        self.assertEqual(result["scenes"][0]["scene"]["subject"],"ISS laboratory")
        self.assertEqual(urlopen.call_count,2)
    def test_planner_regenerates_missing_narration(self):
        import io
        from unittest.mock import patch
        from experiments.cloud_gpu.planner import plan
        scene={"subject":"ISS laboratory","environment":"low Earth orbit",
               "action":"astronaut floating inside the station"}
        draft={"scenes":[{"scene":scene} for _ in range(12)]}
        repaired={"narration":"accurate " * 105}
        replies=[{"response":json.dumps(draft)},{"response":json.dumps(repaired)}]
        def fake_urlopen(request, timeout):
            return io.BytesIO(json.dumps(replies.pop(0)).encode())
        with patch("experiments.cloud_gpu.planner.urllib.request.urlopen",side_effect=fake_urlopen) as mocked:
            out=plan("Why astronauts float","ISS is in continuous free fall")
        self.assertEqual(len(out["narration"].split()),105)
        self.assertEqual(out["scenes"][0]["scene"]["subject"],"ISS laboratory")
        self.assertEqual(mocked.call_count,2)

    def test_planner_regenerates_empty_narration(self):
        import io
        from unittest.mock import patch
        from experiments.cloud_gpu.planner import plan
        scene={"subject":"ISS","environment":"orbit","action":"floats"}
        draft={"narration":"  ","scenes":[{"scene":scene} for _ in range(12)]}
        repaired={"narration":"factual " * 103}
        replies=[{"response":json.dumps(draft)},{"response":json.dumps(repaired)}]
        def fake_urlopen(request, timeout):
            return io.BytesIO(json.dumps(replies.pop(0)).encode())
        with patch("experiments.cloud_gpu.planner.urllib.request.urlopen",side_effect=fake_urlopen) as mocked:
            out=plan("Why astronauts float","ISS is in continuous free fall")
        self.assertEqual(len(out["narration"].split()),103)
        self.assertEqual(mocked.call_count,2)

    def test_planner_rejects_inadequate_script_word_count(self):
        from experiments.cloud_gpu.planner import validate
        row={"scene":{"subject":"ISS","environment":"orbit","action":"floats"}}
        with self.assertRaisesRegex(ValueError,"received 20"):
            validate({"narration":"word "*20,"scenes":[row]*12})
    def test_entrypoint_caches_manifest_for_resume(self):
        import importlib
        from unittest.mock import patch
        runner=importlib.import_module("experiments.cloud_gpu.run")
        row={"scene":{"subject":"ISS","environment":"orbit","action":"floats"}}
        job={"narration":"word "*100,"scenes":[row]*12}
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            (root/"research.json").write_text(json.dumps({
                "topic":"Why astronauts float",
                "sources":[{"title":"ISS","excerpt":"continuous free fall"}]}))
            with patch.object(runner,"plan",return_value=runner.validate(job)) as planner, \
                 patch.object(runner,"run",return_value=root/"render"/"final.mp4") as controller:
                a=runner.execute("Why astronauts float","auto",root,100)
                b=runner.execute("Why astronauts float","auto",root,100)
            self.assertEqual(a,b)
            self.assertEqual(planner.call_count,1)
            self.assertEqual(controller.call_count,2)
            self.assertTrue((root/"manifest.json").exists())
if __name__=="__main__":
    unittest.main()
