from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import List, Optional

import structlog
from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential

from app.config import get_settings
from app.models import Job, JobAnalysis, VisaStatus, RelocationStatus, SeniorityLevel, AnalysisResponse
from app.database import get_database
from app.llm.prompts import JOB_ANALYSIS_SYSTEM_PROMPT, JOB_ANALYSIS_USER_PROMPT, PROMPT_VERSION

logger = structlog.get_logger()


class JobAnalyzer:
    """LLM-based job analyzer for visa classification and skill extraction."""

    def __init__(self):
        self.settings = get_settings()
        self.client = AsyncOpenAI(api_key=self.settings.openai_api_key)
        self.db = get_database()

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=30))
    async def _call_llm(self, title: str, company: str, location: str, tags: List[str], description: str) -> dict:
        """Call OpenAI API with retry logic."""
        user_prompt = JOB_ANALYSIS_USER_PROMPT.format(
            title=title,
            company=company,
            location=location,
            tags=", ".join(tags) if tags else "None",
            description=description[:4000],  # Truncate to avoid token limits
        )

        response = await self.client.chat.completions.create(
            model=self.settings.openai_model,
            messages=[
                {"role": "system", "content": JOB_ANALYSIS_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,  # Low temperature for deterministic output
            response_format={"type": "json_object"},
            max_tokens=1000,
        )

        content = response.choices[0].message.content
        return json.loads(content)

    async def analyze_job(self, job: Job) -> JobAnalysis:
        """Analyze a single job posting using the LLM."""
        try:
            result = await self._call_llm(
                title=job.title,
                company=job.company_name,
                location=job.location,
                tags=job.tags,
                description=job.description,
            )

            analysis = JobAnalysis(
                visa_sponsorship=self._parse_visa_status(result.get("visa_sponsorship", "unclear")),
                visa_reasoning=result.get("visa_reasoning", ""),
                relocation_support=self._parse_relocation_status(result.get("relocation_support", "unclear")),
                relocation_reasoning=result.get("relocation_reasoning", ""),
                seniority_level=self._parse_seniority(result.get("seniority_level", "unknown")),
                core_skills=result.get("core_skills", []),
                language_requirements=result.get("language_requirements", []),
                analysis_model=self.settings.openai_model,
                analysis_timestamp=datetime.now(timezone.utc),
            )

            # Also extract country if provided
            country = result.get("country", "")
            if country:
                await self._update_country(job.id, country)

            return analysis

        except json.JSONDecodeError as e:
            logger.error("Failed to parse LLM response", job_id=job.id, error=str(e))
            raise
        except Exception as e:
            logger.error("LLM analysis failed", job_id=job.id, error=str(e))
            raise

    async def analyze_batch(self, job_ids: Optional[List[str]] = None, limit: int = 50) -> AnalysisResponse:
        """Analyze a batch of unanalyzed jobs."""
        if job_ids:
            jobs = []
            for jid in job_ids:
                job = await self.db.get_job_by_id(jid)
                if job:
                    jobs.append(job)
        else:
            jobs = await self.db.get_unanalyzed_jobs(limit=limit)

        if not jobs:
            return AnalysisResponse(jobs_analyzed=0, jobs_failed=0, message="No jobs to analyze")

        analyzed = 0
        failed = 0

        for job in jobs:
            try:
                analysis = await self.analyze_job(job)
                await self.db.update_job_analysis(job.id, analysis)
                analyzed += 1
                logger.info("Job analyzed", job_id=job.id, visa=analysis.visa_sponsorship.value)
            except Exception as e:
                failed += 1
                logger.error("Failed to analyze job", job_id=job.id, error=str(e))

        message = f"Analysis complete: {analyzed} analyzed, {failed} failed out of {len(jobs)} jobs"
        return AnalysisResponse(jobs_analyzed=analyzed, jobs_failed=failed, message=message)

    async def _update_country(self, job_id: str, country: str):
        """Update the country field for a job."""
        db = self.db
        if db._use_supabase:
            db.client.table("jobs").update({"country": country}).eq("id", job_id).execute()
        else:
            jobs = db._load_local()
            for j in jobs:
                if j["id"] == job_id:
                    j["country"] = country
                    db._save_local(jobs)
                    break

    @staticmethod
    def _parse_visa_status(value: str) -> VisaStatus:
        try:
            return VisaStatus(value.lower().strip())
        except ValueError:
            return VisaStatus.UNCLEAR

    @staticmethod
    def _parse_relocation_status(value: str) -> RelocationStatus:
        try:
            return RelocationStatus(value.lower().strip())
        except ValueError:
            return RelocationStatus.UNCLEAR

    @staticmethod
    def _parse_seniority(value: str) -> SeniorityLevel:
        try:
            return SeniorityLevel(value.lower().strip())
        except ValueError:
            return SeniorityLevel.UNKNOWN
