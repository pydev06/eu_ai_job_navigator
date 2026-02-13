from __future__ import annotations

import json
from typing import Dict, List, Optional

import structlog
from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential

from app.config import get_settings
from app.database import get_database
from app.models import Job, JobMatch, MatchResponse, UserProfile
from app.rag.vectorstore import VectorStore

logger = structlog.get_logger()

FIT_ANALYSIS_SYSTEM_PROMPT = """You are an expert career advisor specializing in EU tech jobs and visa sponsorship.
Given a candidate's profile context and a job description, produce a fit analysis.

Return ONLY valid JSON with these fields:
{
  "fit_score": <float 0-100>,
  "fit_explanation": "<2-3 sentence explanation of overall fit>",
  "matched_skills": ["skill1", "skill2"],
  "missing_skills": ["skill1", "skill2"],
  "resume_relevance_note": "<how resume relates to this job>",
  "github_relevance_note": "<how GitHub projects relate, or 'N/A'>"
}

Be honest and specific. If the candidate is a poor fit, say so clearly.
Score guide: 0-30 poor, 30-50 partial, 50-70 good, 70-85 strong, 85-100 excellent."""

FIT_ANALYSIS_USER_PROMPT = """## Candidate Profile Context
{profile_context}

## Job Details
Title: {title}
Company: {company}
Location: {location}
Skills Required: {skills}
Description excerpt: {description}

Analyze the fit between this candidate and job. Return JSON only."""

PROFILE_SUMMARY_PROMPT = """Summarize this candidate's profile in 2-3 sentences for a recruiter.
Focus on: key skills, experience level, tech stack, and notable projects.

Profile text:
{profile_text}

Return a plain text summary, no JSON."""


class RAGMatchingEngine:
    """RAG-based job matching: embeds profile + jobs, then uses LLM for fit scoring."""

    def __init__(self):
        self.settings = get_settings()
        self.vectorstore = VectorStore()
        self.llm_client = AsyncOpenAI(api_key=self.settings.openai_api_key)
        self.db = get_database()

    async def index_all_analyzed_jobs(self) -> int:
        """Index all analyzed jobs into ChromaDB."""
        jobs, total = await self.db.get_jobs(
            page=1, page_size=500, analyzed_only=True
        )
        if not jobs:
            # Fall back to all jobs if none analyzed yet
            jobs, total = await self.db.get_jobs(page=1, page_size=500)

        job_dicts = [j.model_dump() for j in jobs]
        return self.vectorstore.index_jobs(job_dicts)

    async def index_user_profile(self, profile: UserProfile) -> int:
        """Index a user profile (resume + GitHub) into ChromaDB."""
        github_texts = []
        for repo in profile.github_repos:
            parts = [f"Repository: {repo.name}"]
            if repo.description:
                parts.append(f"Description: {repo.description}")
            if repo.language:
                parts.append(f"Language: {repo.language}")
            if repo.topics:
                parts.append(f"Topics: {', '.join(repo.topics)}")
            if repo.readme_text:
                parts.append(f"README:\n{repo.readme_text[:3000]}")
            github_texts.append("\n".join(parts))

        return self.vectorstore.index_profile(
            profile_id=profile.id,
            resume_text=profile.resume_text,
            github_texts=github_texts,
        )

    async def match_jobs(
        self,
        profile: UserProfile,
        top_k: int = 10,
        visa_filter: Optional[str] = None,
    ) -> MatchResponse:
        """Find and score the best matching jobs for a user profile."""
        # Build query from profile
        query = self._build_profile_query(profile)

        # Vector search for candidate jobs
        filters = None
        if visa_filter:
            filters = {"visa": visa_filter}

        vector_matches = self.vectorstore.find_matching_jobs(
            query_text=query,
            top_k=top_k * 2,  # Get extra candidates for LLM re-ranking
            filters=filters,
        )

        if not vector_matches:
            return MatchResponse(
                matches=[],
                total_matched=0,
                message="No matching jobs found. Try indexing jobs first.",
            )

        # LLM-based fit scoring for top candidates
        matches: List[JobMatch] = []
        profile_summary = await self._summarize_profile(profile)

        for job_id, similarity, meta in vector_matches[:top_k]:
            job = await self.db.get_job_by_id(job_id)
            if not job:
                continue

            try:
                fit = await self._score_fit(profile, job)
                match = JobMatch(
                    job_id=job.id,
                    job_title=job.title,
                    company_name=job.company_name,
                    fit_score=fit.get("fit_score", similarity * 100),
                    fit_explanation=fit.get("fit_explanation", ""),
                    matched_skills=fit.get("matched_skills", []),
                    missing_skills=fit.get("missing_skills", []),
                    resume_relevance=similarity,
                    github_relevance=0.0,
                )
                matches.append(match)
            except Exception as e:
                logger.warning("Fit scoring failed for job", job_id=job_id, error=str(e))
                # Fall back to vector similarity only
                matches.append(JobMatch(
                    job_id=job.id,
                    job_title=job.title,
                    company_name=job.company_name,
                    fit_score=round(similarity * 100, 1),
                    fit_explanation="Score based on profile-job similarity (LLM scoring unavailable).",
                    resume_relevance=similarity,
                ))

        # Sort by fit score descending
        matches.sort(key=lambda m: m.fit_score, reverse=True)

        return MatchResponse(
            matches=matches[:top_k],
            total_matched=len(matches),
            profile_summary=profile_summary,
            message=f"Found {len(matches)} matching jobs for your profile.",
        )

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=2, max=15))
    async def _score_fit(self, profile: UserProfile, job: Job) -> Dict:
        """Use LLM to score fit between profile and job."""
        # Get relevant profile context via RAG
        job_text = f"{job.title} at {job.company_name}: {', '.join(job.core_skills)}"
        profile_chunks = self.vectorstore.find_profile_context(
            query_text=job_text,
            profile_id=profile.id,
            top_k=3,
        )
        profile_context = "\n---\n".join(profile_chunks) if profile_chunks else profile.resume_text[:2000]

        import re
        clean_desc = re.sub(r"<[^>]+>", " ", job.description)
        clean_desc = re.sub(r"\s+", " ", clean_desc).strip()

        user_prompt = FIT_ANALYSIS_USER_PROMPT.format(
            profile_context=profile_context,
            title=job.title,
            company=job.company_name,
            location=job.location,
            skills=", ".join(job.core_skills) if job.core_skills else "Not specified",
            description=clean_desc[:2000],
        )

        response = await self.llm_client.chat.completions.create(
            model=self.settings.openai_model,
            messages=[
                {"role": "system", "content": FIT_ANALYSIS_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.3,
            max_tokens=500,
        )

        content = response.choices[0].message.content.strip()
        # Extract JSON from response
        if "```" in content:
            content = content.split("```")[1]
            if content.startswith("json"):
                content = content[4:]
            content = content.strip()

        return json.loads(content)

    async def _summarize_profile(self, profile: UserProfile) -> str:
        """Generate a brief profile summary using LLM."""
        profile_text_parts = []
        if profile.resume_text:
            profile_text_parts.append(f"Resume:\n{profile.resume_text[:2000]}")
        if profile.github_repos:
            repos_summary = ", ".join(
                f"{r.name} ({r.language or 'unknown'})" for r in profile.github_repos[:5]
            )
            profile_text_parts.append(f"GitHub repos: {repos_summary}")

        if not profile_text_parts:
            return "No profile data available."

        try:
            response = await self.llm_client.chat.completions.create(
                model=self.settings.openai_model,
                messages=[
                    {"role": "user", "content": PROFILE_SUMMARY_PROMPT.format(
                        profile_text="\n".join(profile_text_parts)
                    )},
                ],
                temperature=0.3,
                max_tokens=200,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            logger.warning("Profile summary failed", error=str(e))
            return "Profile summary unavailable."

    @staticmethod
    def _build_profile_query(profile: UserProfile) -> str:
        """Build a search query from user profile for vector matching."""
        parts = []
        if profile.resume_text:
            parts.append(profile.resume_text[:1500])
        for repo in profile.github_repos[:5]:
            if repo.description:
                parts.append(repo.description)
            if repo.language:
                parts.append(repo.language)
            if repo.topics:
                parts.append(", ".join(repo.topics))
        return "\n".join(parts) if parts else "software developer"
