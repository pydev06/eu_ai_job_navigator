from __future__ import annotations

import json
import re
from typing import Dict, List, Optional

import structlog
from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential

from app.config import get_settings
from app.database import get_database
from app.models import (
    CoverLetter,
    CoverLetterResponse,
    InterviewPrep,
    InterviewPrepResponse,
    Job,
    TailoredResume,
    TailorResponse,
    UserProfile,
)
from app.llm.prompts import (
    RESUME_TAILOR_SYSTEM_PROMPT,
    RESUME_TAILOR_USER_PROMPT,
    COVER_LETTER_SYSTEM_PROMPT,
    COVER_LETTER_USER_PROMPT,
    INTERVIEW_PREP_SYSTEM_PROMPT,
    INTERVIEW_PREP_USER_PROMPT,
)
from app.rag.vectorstore import VectorStore
from app.rag import profile_store

logger = structlog.get_logger()


def _clean_description(desc: str) -> str:
    """Strip HTML tags and normalize whitespace."""
    clean = re.sub(r"<[^>]+>", " ", desc)
    return re.sub(r"\s+", " ", clean).strip()


def _extract_json(content: str) -> Dict:
    """Extract JSON from LLM response, handling markdown fences."""
    content = content.strip()
    if "```" in content:
        parts = content.split("```")
        for part in parts:
            part = part.strip()
            if part.startswith("json"):
                part = part[4:].strip()
            try:
                return json.loads(part)
            except json.JSONDecodeError:
                continue
    return json.loads(content)


class ApplicationAutomation:
    """Phase 3: Resume tailoring, cover letter generation, and interview prep."""

    def __init__(self):
        self.settings = get_settings()
        self.client = AsyncOpenAI(api_key=self.settings.openai_api_key)
        self.db = get_database()

    async def _get_job_and_profile(self, job_id: str) -> tuple:
        """Fetch job and profile, raising errors if missing."""
        job = await self.db.get_job_by_id(job_id)
        if not job:
            raise ValueError(f"Job '{job_id}' not found")

        profile = profile_store.get_profile()
        if not profile.resume_text and not profile.github_repos:
            raise ValueError("No profile data. Upload a resume or connect GitHub first.")

        return job, profile

    def _build_profile_context(self, profile: UserProfile, job: Job) -> str:
        """Build relevant profile context using RAG when available."""
        parts = []
        if profile.resume_text:
            try:
                vs = VectorStore()
                job_query = f"{job.title} at {job.company_name}: {', '.join(job.core_skills)}"
                chunks = vs.find_profile_context(job_query, profile.id, top_k=4)
                if chunks:
                    parts.append("Relevant profile excerpts:\n" + "\n---\n".join(chunks))
                else:
                    parts.append(f"Resume:\n{profile.resume_text[:3000]}")
            except Exception:
                parts.append(f"Resume:\n{profile.resume_text[:3000]}")

        if profile.github_repos:
            repos_text = []
            for r in profile.github_repos[:5]:
                repo_line = f"- {r.name}"
                if r.language:
                    repo_line += f" ({r.language})"
                if r.description:
                    repo_line += f": {r.description}"
                repos_text.append(repo_line)
            parts.append("GitHub Projects:\n" + "\n".join(repos_text))

        return "\n\n".join(parts) if parts else "No profile data available."

    # --- Resume Tailoring ---

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=2, max=15))
    async def tailor_resume(self, job_id: str) -> TailorResponse:
        """Tailor the user's resume for a specific job."""
        job, profile = await self._get_job_and_profile(job_id)

        clean_desc = _clean_description(job.description)

        user_prompt = RESUME_TAILOR_USER_PROMPT.format(
            resume_text=profile.resume_text[:4000],
            job_title=job.title,
            company=job.company_name,
            location=job.location,
            required_skills=", ".join(job.core_skills) if job.core_skills else "Not specified",
            job_description=clean_desc[:3000],
        )

        response = await self.client.chat.completions.create(
            model=self.settings.openai_model,
            messages=[
                {"role": "system", "content": RESUME_TAILOR_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.4,
            max_tokens=2000,
        )

        content = response.choices[0].message.content.strip()
        data = _extract_json(content)

        resume = TailoredResume(**data)
        logger.info("Resume tailored", job_id=job_id, changes=len(resume.changes_made))

        return TailorResponse(
            job_id=job.id,
            job_title=job.title,
            company_name=job.company_name,
            resume=resume,
            message=f"Resume tailored for {job.title} at {job.company_name}.",
        )

    # --- Cover Letter Generation ---

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=2, max=15))
    async def generate_cover_letter(self, job_id: str) -> CoverLetterResponse:
        """Generate a tailored cover letter for a specific job."""
        job, profile = await self._get_job_and_profile(job_id)

        profile_context = self._build_profile_context(profile, job)
        clean_desc = _clean_description(job.description)

        user_prompt = COVER_LETTER_USER_PROMPT.format(
            profile_context=profile_context,
            job_title=job.title,
            company=job.company_name,
            location=job.location,
            job_description=clean_desc[:3000],
            matched_skills=", ".join(job.core_skills[:10]) if job.core_skills else "Not analyzed",
            missing_skills="Not analyzed",
            fit_score="N/A",
        )

        response = await self.client.chat.completions.create(
            model=self.settings.openai_model,
            messages=[
                {"role": "system", "content": COVER_LETTER_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.5,
            max_tokens=1500,
        )

        content = response.choices[0].message.content.strip()
        data = _extract_json(content)

        letter = CoverLetter(**data)
        logger.info("Cover letter generated", job_id=job_id)

        return CoverLetterResponse(
            job_id=job.id,
            job_title=job.title,
            company_name=job.company_name,
            letter=letter,
            message=f"Cover letter generated for {job.title} at {job.company_name}.",
        )

    # --- Interview Prep ---

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=2, max=15))
    async def prepare_interview(self, job_id: str) -> InterviewPrepResponse:
        """Generate interview preparation materials for a specific job."""
        job, profile = await self._get_job_and_profile(job_id)

        profile_context = self._build_profile_context(profile, job)
        clean_desc = _clean_description(job.description)

        user_prompt = INTERVIEW_PREP_USER_PROMPT.format(
            profile_context=profile_context,
            job_title=job.title,
            company=job.company_name,
            location=job.location,
            required_skills=", ".join(job.core_skills) if job.core_skills else "Not specified",
            job_description=clean_desc[:3000],
            matched_skills=", ".join(job.core_skills[:10]) if job.core_skills else "Not analyzed",
            missing_skills="Not analyzed",
        )

        response = await self.client.chat.completions.create(
            model=self.settings.openai_model,
            messages=[
                {"role": "system", "content": INTERVIEW_PREP_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.4,
            max_tokens=3000,
        )

        content = response.choices[0].message.content.strip()
        data = _extract_json(content)

        prep = InterviewPrep(**data)
        logger.info(
            "Interview prep generated",
            job_id=job_id,
            tech_qs=len(prep.technical_questions),
            behavioral_qs=len(prep.behavioral_questions),
        )

        return InterviewPrepResponse(
            job_id=job.id,
            job_title=job.title,
            company_name=job.company_name,
            prep=prep,
            message=f"Interview prep generated for {job.title} at {job.company_name}.",
        )
