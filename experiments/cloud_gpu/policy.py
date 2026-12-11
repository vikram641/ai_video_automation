"""Fail-closed local execution policy."""
import time
from dataclasses import dataclass, field

@dataclass
class Budget:
    max_session_seconds: int = 7200
    started: float = field(default_factory=time.monotonic)

    def check(self):
        if time.monotonic() - self.started >= self.max_session_seconds:
            raise RuntimeError("Session budget exhausted; resume later")

    def remaining(self):
        self.check()
        return max(1, int(self.max_session_seconds - (time.monotonic() - self.started)))
