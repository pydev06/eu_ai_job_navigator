from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, File, Query, UploadFile, HTTPException
import structlog

from app.models import (
    GitHubIngestRequest,
    JobMatch,
    MatchResponse,
    ProfileResponse,
    UserProfile,
)
from app.rag.resume_parser import ResumeParser
from app.rag.github_ingestion import GitHubIngestionEngine
from app.rag.matching import RAGMatchingEngine
from app.rag.vectorstore import VectorStore
from app.rag import profile_store

logger = structlog.get_logger()

router = APIRouter()


# --- Resume Upload ---

@router.post("/profile/resume", response_model=ProfileResponse)
async def upload_resume(file: UploadFile = File(...)):
    """Upload a resume (PDF, DOCX, or TXT) and extract text."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    parser = ResumeParser()
    file_bytes = await file.read()

    if len(file_bytes) > 10 * 1024 * 1024:  # 10MB limit
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    try:
        resume_text = await parser.parse(file_bytes, file.filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    await parser.save_file(file_bytes, file.filename)
    profile = profile_store.update_resume(resume_text, file.filename)

    # Index into vector store
    try:
        engine = RAGMatchingEngine()
        await engine.index_user_profile(profile)
    except Exception as e:
        logger.warning("Failed to index profile after resume upload", error=str(e))

    return ProfileResponse(
        profile=profile,
        message=f"Resume '{file.filename}' uploaded and parsed ({len(resume_text)} chars).",
    )


# --- GitHub Ingestion ---

@router.post("/profile/github", response_model=ProfileResponse)
async def ingest_github(request: GitHubIngestRequest):
    """Fetch GitHub repos and READMEs for a user."""
    engine = GitHubIngestionEngine()

    try:
        repos = await engine.fetch_user_repos(
            username=request.username,
            max_repos=request.max_repos,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    profile = profile_store.update_github(request.username, repos)

    # Index into vector store
    try:
        matching = RAGMatchingEngine()
        await matching.index_user_profile(profile)
    except Exception as e:
        logger.warning("Failed to index profile after GitHub ingest", error=str(e))

    return ProfileResponse(
        profile=profile,
        message=f"Fetched {len(repos)} repos for GitHub user '{request.username}'.",
    )


# --- Get Profile ---

@router.get("/profile", response_model=ProfileResponse)
async def get_profile():
    """Get the current user profile."""
    profile = profile_store.get_profile()
    return ProfileResponse(profile=profile, message="Profile retrieved.")


# --- Job Matching ---

@router.post("/match", response_model=MatchResponse)
async def match_jobs(
    top_k: int = Query(10, ge=1, le=50, description="Number of matches to return"),
    visa_filter: Optional[str] = Query(None, description="Filter: yes, no, unclear"),
):
    """Find best matching jobs for the user's profile using RAG."""
    profile = profile_store.get_profile()

    if not profile.resume_text and not profile.github_repos:
        raise HTTPException(
            status_code=400,
            detail="Upload a resume or connect GitHub first.",
        )

    engine = RAGMatchingEngine()

    # Ensure jobs are indexed
    indexed = await engine.index_all_analyzed_jobs()
    logger.info("Jobs indexed for matching", count=indexed)

    return await engine.match_jobs(
        profile=profile,
        top_k=top_k,
        visa_filter=visa_filter,
    )


# --- Vector Store Stats ---

@router.get("/vectors/stats")
async def vector_stats():
    """Get vector store statistics."""
    vs = VectorStore()
    return vs.get_stats()


# --- Index Jobs into Vector Store ---

@router.post("/vectors/index-jobs")
async def index_jobs():
    """Index all jobs into ChromaDB for RAG matching."""
    engine = RAGMatchingEngine()
    count = await engine.index_all_analyzed_jobs()
    return {"jobs_indexed": count, "message": f"Indexed {count} jobs into vector store."}


# --- GDPR: Delete Profile ---

@router.delete("/profile")
async def delete_profile():
    """Delete all user data (GDPR compliance)."""
    # Delete profile file
    deleted = profile_store.delete_profile()

    # Delete vectors
    try:
        vs = VectorStore()
        vs.delete_profile("default_user")
    except Exception as e:
        logger.warning("Failed to delete profile vectors", error=str(e))

    return {
        "deleted": deleted,
        "message": "All user data has been deleted.",
    }
