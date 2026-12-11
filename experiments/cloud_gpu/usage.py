"""Conservative local usage ledger; not an authoritative Kaggle quota API."""
import json
import time
from pathlib import Path
from datetime import datetime, timezone
import os

class UsageLedger:
    def __init__(self,path,limit_seconds):
        self.path=Path(path)
        self.limit=int(limit_seconds)
        if self.limit <= 0:
            raise ValueError("Positive budget required")
    def remaining(self):
        records=json.loads(self.path.read_text()) if self.path.exists() else []
        cutoff=time.time()-7*86400
        return max(0,self.limit-sum(r["seconds"] for r in records if r["at"]>=cutoff))
    def reserve(self,seconds):
        # Charge full reserved time conservatively, including interrupted sessions.
        if not 0 < seconds <= self.remaining():
            raise RuntimeError("Configured rolling usage budget exhausted")
        records=json.loads(self.path.read_text()) if self.path.exists() else []
        records.append({"at":time.time(),"seconds":seconds})
        self.path.parent.mkdir(parents=True,exist_ok=True)
        tmp=self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(records))
        os.replace(tmp,self.path)
