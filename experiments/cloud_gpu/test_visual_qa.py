import unittest
import json
import tempfile
from pathlib import Path
from .visual_qa import review_asset, parse_review, DIMENSIONS

class ReviewTests(unittest.TestCase):
    def test_invalid_scores(self):
        with self.assertRaises(ValueError):
            parse_review('{"scores":{}}')
    def test_rejection_and_approval(self):
        with tempfile.TemporaryDirectory() as d:
            asset=Path(d)/"asset"
            asset.write_bytes(b"sample")
            approval=Path(d)/"approval.json"
            for score in (7,8):
                raw=json.dumps({"scores":dict.fromkeys(DIMENSIONS,score),"critical":False,"issues":[]})
                result=review_asset(asset,approval,lambda a,e:raw,expected={})
                self.assertEqual(result["approved"],score==8)
