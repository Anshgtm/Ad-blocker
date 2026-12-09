from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Dict, Optional
from app.schemas.jobs import JobErrorSchema, JobResultSchema, JobStatus


@dataclass
class AiJobRecord:
    job_id: str
    mode: str
    provider: str
    status: JobStatus = "queued"
    stage: str = "queued"
    progress: Optional[int] = None
    is_mock: bool = False
    intermediate_image_key: Optional[str] = None
    result: Optional[JobResultSchema] = None
    error: Optional[JobErrorSchema] = None
    cancel_event: asyncio.Event = field(default_factory=asyncio.Event)
    task: Optional[asyncio.Task[None]] = None


class JobStore:
    def __init__(self) -> None:
        self._jobs: Dict[str, AiJobRecord] = {}

    def create(self, job_id: str, mode: str, provider: str, is_mock: bool = False) -> AiJobRecord:
        record = AiJobRecord(job_id=job_id, mode=mode, provider=provider, is_mock=is_mock)
        self._jobs[job_id] = record
        return record

    def get(self, job_id: str) -> Optional[AiJobRecord]:
        return self._jobs.get(job_id)

    def count_active(self) -> int:
        return sum(
            1
            for j in self._jobs.values()
            if j.status in ("queued", "started", "preprocessing", "generating", "postprocessing")
        )

    def cancel(self, job_id: str) -> Optional[AiJobRecord]:
        record = self._jobs.get(job_id)
        if not record:
            return None
        record.cancel_event.set()
        if record.status not in ("completed", "failed", "cancelled"):
            record.status = "cancelled"
            record.stage = "cancelled"
            record.error = JobErrorSchema(code="CANCELLED", message="Cancelled by caller")
        if record.task and not record.task.done():
            record.task.cancel()
        return record


job_store = JobStore()
