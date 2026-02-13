from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

import structlog
from supabase import create_client, Client

from app.config import get_settings
from app.models import Job, RawJob, JobAnalysis, VisaStatus, RelocationStatus, SeniorityLevel

logger = structlog.get_logger()


class Database:
    """Supabase database client for job storage and retrieval."""

    def __init__(self):
        settings = get_settings()
        if settings.supabase_url and settings.supabase_key:
            self.client: Client = create_client(settings.supabase_url, settings.supabase_key)
            self._use_supabase = True
        else:
            logger.warning("Supabase not configured, using local JSON file storage")
            self._use_supabase = False
            self._local_file = os.path.join(os.path.dirname(__file__), "..", "data", "jobs.json")
            os.makedirs(os.path.dirname(self._local_file), exist_ok=True)

    # --- Local JSON fallback ---

    def _load_local(self) -> List[Dict]:
        if not os.path.exists(self._local_file):
            return []
        with open(self._local_file, "r") as f:
            return json.load(f)

    def _save_local(self, jobs: List[Dict]):
        with open(self._local_file, "w") as f:
            json.dump(jobs, f, indent=2, default=str)

    # --- Core Operations ---

    async def upsert_job(self, raw_job: RawJob) -> Tuple[bool, str]:
        """Insert or skip a job. Returns (is_new, job_id)."""
        now = datetime.now(timezone.utc).isoformat()

        if self._use_supabase:
            existing = (
                self.client.table("jobs")
                .select("id")
                .eq("slug", raw_job.slug)
                .execute()
            )
            if existing.data:
                return False, existing.data[0]["id"]

            result = self.client.table("jobs").insert({
                "slug": raw_job.slug,
                "company_name": raw_job.company_name,
                "title": raw_job.title,
                "description": raw_job.description,
                "url": raw_job.url,
                "location": raw_job.location,
                "tags": raw_job.tags,
                "remote": raw_job.remote,
                "source": raw_job.source,
                "created_at": raw_job.created_at.isoformat() if raw_job.created_at else now,
                "ingested_at": now,
                "is_analyzed": False,
            }).execute()
            return True, result.data[0]["id"]
        else:
            jobs = self._load_local()
            for job in jobs:
                if job["slug"] == raw_job.slug:
                    return False, job["id"]

            job_id = f"local_{len(jobs) + 1}_{raw_job.slug[:30]}"
            jobs.append({
                "id": job_id,
                "slug": raw_job.slug,
                "company_name": raw_job.company_name,
                "title": raw_job.title,
                "description": raw_job.description,
                "url": raw_job.url,
                "location": raw_job.location,
                "country": "",
                "tags": raw_job.tags,
                "remote": raw_job.remote,
                "source": raw_job.source,
                "created_at": raw_job.created_at.isoformat() if raw_job.created_at else now,
                "ingested_at": now,
                "is_analyzed": False,
                "visa_sponsorship": "unclear",
                "visa_reasoning": "",
                "relocation_support": "unclear",
                "relocation_reasoning": "",
                "seniority_level": "unknown",
                "core_skills": [],
                "language_requirements": [],
                "analysis_model": "",
                "analysis_timestamp": None,
                "rank_score": 0.0,
            })
            self._save_local(jobs)
            return True, job_id

    async def update_job_analysis(self, job_id: str, analysis: JobAnalysis) -> bool:
        """Update a job with LLM analysis results."""
        now = datetime.now(timezone.utc).isoformat()
        update_data = {
            "visa_sponsorship": analysis.visa_sponsorship.value,
            "visa_reasoning": analysis.visa_reasoning,
            "relocation_support": analysis.relocation_support.value,
            "relocation_reasoning": analysis.relocation_reasoning,
            "seniority_level": analysis.seniority_level.value,
            "core_skills": analysis.core_skills,
            "language_requirements": analysis.language_requirements,
            "analysis_model": analysis.analysis_model,
            "analysis_timestamp": now,
            "is_analyzed": True,
        }

        if self._use_supabase:
            self.client.table("jobs").update(update_data).eq("id", job_id).execute()
            return True
        else:
            jobs = self._load_local()
            for job in jobs:
                if job["id"] == job_id:
                    job.update(update_data)
                    self._save_local(jobs)
                    return True
            return False

    async def update_job_rank(self, job_id: str, rank_score: float) -> bool:
        """Update the rank score for a job."""
        if self._use_supabase:
            self.client.table("jobs").update({"rank_score": rank_score}).eq("id", job_id).execute()
            return True
        else:
            jobs = self._load_local()
            for job in jobs:
                if job["id"] == job_id:
                    job["rank_score"] = rank_score
                    self._save_local(jobs)
                    return True
            return False

    async def get_jobs(
        self,
        page: int = 1,
        page_size: int = 20,
        visa_filter: Optional[str] = None,
        country_filter: Optional[str] = None,
        analyzed_only: bool = False,
        sort_by: str = "rank_score",
    ) -> Tuple[List[Job], int]:
        """Get paginated, filtered, sorted jobs."""
        offset = (page - 1) * page_size

        if self._use_supabase:
            query = self.client.table("jobs").select("*", count="exact")
            if visa_filter:
                query = query.eq("visa_sponsorship", visa_filter)
            if country_filter:
                query = query.eq("country", country_filter)
            if analyzed_only:
                query = query.eq("is_analyzed", True)

            query = query.order(sort_by, desc=True)
            result = query.range(offset, offset + page_size - 1).execute()

            jobs = [self._row_to_job(row) for row in result.data]
            total = result.count or len(jobs)
            return jobs, total
        else:
            all_jobs = self._load_local()

            if visa_filter:
                all_jobs = [j for j in all_jobs if j.get("visa_sponsorship") == visa_filter]
            if country_filter:
                all_jobs = [j for j in all_jobs if j.get("country") == country_filter]
            if analyzed_only:
                all_jobs = [j for j in all_jobs if j.get("is_analyzed")]

            all_jobs.sort(key=lambda j: j.get(sort_by, 0), reverse=True)
            total = len(all_jobs)
            page_jobs = all_jobs[offset:offset + page_size]
            return [self._dict_to_job(j) for j in page_jobs], total

    async def get_unanalyzed_jobs(self, limit: int = 50) -> List[Job]:
        """Get jobs that haven't been analyzed yet."""
        if self._use_supabase:
            result = (
                self.client.table("jobs")
                .select("*")
                .eq("is_analyzed", False)
                .limit(limit)
                .execute()
            )
            return [self._row_to_job(row) for row in result.data]
        else:
            all_jobs = self._load_local()
            unanalyzed = [j for j in all_jobs if not j.get("is_analyzed")][:limit]
            return [self._dict_to_job(j) for j in unanalyzed]

    async def get_job_by_id(self, job_id: str) -> Optional[Job]:
        """Get a single job by ID."""
        if self._use_supabase:
            result = self.client.table("jobs").select("*").eq("id", job_id).execute()
            if result.data:
                return self._row_to_job(result.data[0])
            return None
        else:
            all_jobs = self._load_local()
            for j in all_jobs:
                if j["id"] == job_id:
                    return self._dict_to_job(j)
            return None

    async def get_job_count(self) -> dict:
        """Get job counts by status."""
        if self._use_supabase:
            total = self.client.table("jobs").select("id", count="exact").execute()
            analyzed = self.client.table("jobs").select("id", count="exact").eq("is_analyzed", True).execute()
            visa_yes = self.client.table("jobs").select("id", count="exact").eq("visa_sponsorship", "yes").execute()
            return {
                "total": total.count or 0,
                "analyzed": analyzed.count or 0,
                "visa_sponsored": visa_yes.count or 0,
            }
        else:
            all_jobs = self._load_local()
            return {
                "total": len(all_jobs),
                "analyzed": sum(1 for j in all_jobs if j.get("is_analyzed")),
                "visa_sponsored": sum(1 for j in all_jobs if j.get("visa_sponsorship") == "yes"),
            }

    # --- Helpers ---

    def _row_to_job(self, row: dict) -> Job:
        return Job(
            id=str(row.get("id", "")),
            slug=row.get("slug", ""),
            company_name=row.get("company_name", ""),
            title=row.get("title", ""),
            description=row.get("description", ""),
            url=row.get("url", ""),
            location=row.get("location", ""),
            country=row.get("country", ""),
            tags=row.get("tags", []),
            remote=row.get("remote", False),
            source=row.get("source", "arbeitnow"),
            created_at=row.get("created_at"),
            ingested_at=row.get("ingested_at"),
            visa_sponsorship=row.get("visa_sponsorship", "unclear"),
            visa_reasoning=row.get("visa_reasoning", ""),
            relocation_support=row.get("relocation_support", "unclear"),
            relocation_reasoning=row.get("relocation_reasoning", ""),
            seniority_level=row.get("seniority_level", "unknown"),
            core_skills=row.get("core_skills", []),
            language_requirements=row.get("language_requirements", []),
            is_analyzed=row.get("is_analyzed", False),
            analysis_model=row.get("analysis_model", ""),
            analysis_timestamp=row.get("analysis_timestamp"),
            rank_score=row.get("rank_score", 0.0),
        )

    def _dict_to_job(self, d: dict) -> Job:
        return self._row_to_job(d)


# Singleton
_db: Optional[Database] = None


def get_database() -> Database:
    global _db
    if _db is None:
        _db = Database()
    return _db
