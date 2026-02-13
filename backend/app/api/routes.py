from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Query, HTTPException

from app.models import (
    JobListResponse,
    JobAnalysisRequest,
    IngestionResponse,
    AnalysisResponse,
    HealthResponse,
    Job,
)
from app.database import get_database
from app.jobs.ingestion import JobIngestionEngine
from app.llm.analyzer import JobAnalyzer
from app.jobs.ranking import JobRanker

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
async def health_check():
    return HealthResponse(
        status="ok",
        version="0.1.0",
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/jobs", response_model=JobListResponse)
async def list_jobs(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    visa_filter: Optional[str] = Query(None, description="Filter by visa status: yes, no, unclear"),
    country_filter: Optional[str] = Query(None, description="Filter by country code (e.g., DE, NL)"),
    analyzed_only: bool = Query(False, description="Only return analyzed jobs"),
    sort_by: str = Query("rank_score", description="Sort field: rank_score, created_at"),
):
    db = get_database()
    jobs, total = await db.get_jobs(
        page=page,
        page_size=page_size,
        visa_filter=visa_filter,
        country_filter=country_filter,
        analyzed_only=analyzed_only,
        sort_by=sort_by,
    )
    return JobListResponse(jobs=jobs, total=total, page=page, page_size=page_size)


@router.get("/jobs/stats/summary")
async def job_stats():
    db = get_database()
    return await db.get_job_count()


@router.get("/jobs/{job_id}", response_model=Job)
async def get_job(job_id: str):
    db = get_database()
    job = await db.get_job_by_id(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.post("/ingest", response_model=IngestionResponse)
async def ingest_jobs(max_pages: int = Query(3, ge=1, le=10)):
    engine = JobIngestionEngine()
    return await engine.ingest_from_arbeitnow(max_pages=max_pages)


@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_jobs(request: JobAnalysisRequest = JobAnalysisRequest()):
    analyzer = JobAnalyzer()
    return await analyzer.analyze_batch(
        job_ids=request.job_ids if request.job_ids else None,
    )


@router.post("/rank")
async def rank_jobs():
    ranker = JobRanker()
    ranked = await ranker.rank_all_analyzed_jobs()
    return {"jobs_ranked": ranked, "message": f"Ranked {ranked} jobs"}


@router.post("/pipeline")
async def run_full_pipeline(max_pages: int = Query(2, ge=1, le=10)):
    """Run the full Phase 1 pipeline: ingest → analyze → rank."""
    # Step 1: Ingest
    engine = JobIngestionEngine()
    ingestion_result = await engine.ingest_from_arbeitnow(max_pages=max_pages)

    # Step 2: Analyze
    analyzer = JobAnalyzer()
    analysis_result = await analyzer.analyze_batch()

    # Step 3: Rank
    ranker = JobRanker()
    ranked = await ranker.rank_all_analyzed_jobs()

    return {
        "ingestion": ingestion_result.model_dump(),
        "analysis": analysis_result.model_dump(),
        "ranking": {"jobs_ranked": ranked},
        "message": "Full pipeline complete",
    }
