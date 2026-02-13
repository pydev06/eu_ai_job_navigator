from __future__ import annotations

from fastapi import APIRouter, HTTPException
import structlog

from app.models import (
    TailorRequest,
    TailorResponse,
    CoverLetterRequest,
    CoverLetterResponse,
    InterviewPrepRequest,
    InterviewPrepResponse,
)
from app.llm.application import ApplicationAutomation

logger = structlog.get_logger()

router = APIRouter()


@router.post("/apply/tailor-resume", response_model=TailorResponse)
async def tailor_resume(request: TailorRequest):
    """Tailor the user's resume for a specific job posting."""
    engine = ApplicationAutomation()
    try:
        return await engine.tailor_resume(request.job_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("Resume tailoring failed", error=str(e))
        raise HTTPException(status_code=500, detail=f"Resume tailoring failed: {e}")


@router.post("/apply/cover-letter", response_model=CoverLetterResponse)
async def generate_cover_letter(request: CoverLetterRequest):
    """Generate a tailored cover letter for a specific job posting."""
    engine = ApplicationAutomation()
    try:
        return await engine.generate_cover_letter(request.job_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("Cover letter generation failed", error=str(e))
        raise HTTPException(status_code=500, detail=f"Cover letter generation failed: {e}")


@router.post("/apply/interview-prep", response_model=InterviewPrepResponse)
async def interview_prep(request: InterviewPrepRequest):
    """Generate interview preparation materials for a specific job posting."""
    engine = ApplicationAutomation()
    try:
        return await engine.prepare_interview(request.job_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("Interview prep generation failed", error=str(e))
        raise HTTPException(status_code=500, detail=f"Interview prep generation failed: {e}")
