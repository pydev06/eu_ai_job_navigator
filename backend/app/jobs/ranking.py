import structlog
from app.models import Job, VisaStatus, RelocationStatus, SeniorityLevel
from app.database import get_database

logger = structlog.get_logger()


class JobRanker:
    """Ranks jobs based on visa sponsorship likelihood and other signals.
    
    Scoring weights (Phase 1 — rule-based):
    - Visa sponsorship: 40 points (yes=40, unclear=15, no=0)
    - Relocation support: 25 points (yes=25, unclear=10, no=0)
    - Remote friendly: 10 points
    - Seniority match: 15 points (configurable target)
    - Recency: 10 points (newer = higher)
    """

    VISA_SCORES = {
        VisaStatus.YES: 40,
        VisaStatus.UNCLEAR: 15,
        VisaStatus.NO: 0,
    }

    RELOCATION_SCORES = {
        RelocationStatus.YES: 25,
        RelocationStatus.UNCLEAR: 10,
        RelocationStatus.NO: 0,
    }

    SENIORITY_SCORES = {
        SeniorityLevel.JUNIOR: 5,
        SeniorityLevel.MID: 15,
        SeniorityLevel.SENIOR: 15,
        SeniorityLevel.LEAD: 10,
        SeniorityLevel.PRINCIPAL: 8,
        SeniorityLevel.UNKNOWN: 7,
    }

    def __init__(self, target_seniority: SeniorityLevel = SeniorityLevel.MID):
        self.target_seniority = target_seniority
        self.db = get_database()

    def compute_score(self, job: Job) -> float:
        """Compute a rank score (0-100) for a single job."""
        score = 0.0

        # Visa sponsorship (40 pts max)
        score += self.VISA_SCORES.get(job.visa_sponsorship, 0)

        # Relocation support (25 pts max)
        score += self.RELOCATION_SCORES.get(job.relocation_support, 0)

        # Remote friendly (10 pts max)
        if job.remote:
            score += 10

        # Seniority match (15 pts max)
        if job.seniority_level == self.target_seniority:
            score += 15
        else:
            score += self.SENIORITY_SCORES.get(job.seniority_level, 0)

        # Recency bonus (10 pts max) — newer jobs score higher
        if job.created_at:
            from datetime import datetime, timezone
            age_days = (datetime.now(timezone.utc) - job.created_at).days
            if age_days <= 3:
                score += 10
            elif age_days <= 7:
                score += 7
            elif age_days <= 14:
                score += 4
            elif age_days <= 30:
                score += 2

        return min(score, 100.0)

    async def rank_all_analyzed_jobs(self) -> int:
        """Rank all analyzed jobs and update their scores in the database."""
        jobs, total = await self.db.get_jobs(page=1, page_size=1000, analyzed_only=True)
        ranked = 0

        for job in jobs:
            score = self.compute_score(job)
            await self.db.update_job_rank(job.id, score)
            ranked += 1

        logger.info("Ranking complete", jobs_ranked=ranked)
        return ranked
