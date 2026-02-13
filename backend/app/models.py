from __future__ import annotations

from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from enum import Enum


class VisaStatus(str, Enum):
    YES = "yes"
    NO = "no"
    UNCLEAR = "unclear"


class RelocationStatus(str, Enum):
    YES = "yes"
    NO = "no"
    UNCLEAR = "unclear"


class SeniorityLevel(str, Enum):
    JUNIOR = "junior"
    MID = "mid"
    SENIOR = "senior"
    LEAD = "lead"
    PRINCIPAL = "principal"
    UNKNOWN = "unknown"


# --- Raw Job from API ---

class RawJob(BaseModel):
    slug: str
    company_name: str
    title: str
    description: str
    url: str
    location: str
    tags: List[str] = []
    remote: bool = False
    created_at: Optional[datetime] = None
    source: str = "arbeitnow"


# --- LLM Analysis Result ---

class JobAnalysis(BaseModel):
    visa_sponsorship: VisaStatus = VisaStatus.UNCLEAR
    visa_reasoning: str = ""
    relocation_support: RelocationStatus = RelocationStatus.UNCLEAR
    relocation_reasoning: str = ""
    seniority_level: SeniorityLevel = SeniorityLevel.UNKNOWN
    core_skills: List[str] = []
    language_requirements: List[str] = []
    analysis_model: str = ""
    analysis_timestamp: Optional[datetime] = None


# --- Stored Job (Raw + Analysis) ---

class Job(BaseModel):
    id: str = ""
    slug: str
    company_name: str
    title: str
    description: str
    url: str
    location: str
    country: str = ""
    tags: List[str] = []
    remote: bool = False
    source: str = "arbeitnow"
    created_at: Optional[datetime] = None
    ingested_at: Optional[datetime] = None

    # Analysis fields
    visa_sponsorship: VisaStatus = VisaStatus.UNCLEAR
    visa_reasoning: str = ""
    relocation_support: RelocationStatus = RelocationStatus.UNCLEAR
    relocation_reasoning: str = ""
    seniority_level: SeniorityLevel = SeniorityLevel.UNKNOWN
    core_skills: List[str] = []
    language_requirements: List[str] = []
    is_analyzed: bool = False
    analysis_model: str = ""
    analysis_timestamp: Optional[datetime] = None

    # Ranking
    rank_score: float = 0.0


# --- API Response Models ---

class JobListResponse(BaseModel):
    jobs: List[Job]
    total: int
    page: int
    page_size: int


class JobAnalysisRequest(BaseModel):
    job_ids: List[str] = Field(default=[], description="Specific job IDs to analyze. Empty = analyze all unanalyzed.")


class IngestionResponse(BaseModel):
    jobs_fetched: int
    jobs_new: int
    jobs_skipped: int
    message: str


class AnalysisResponse(BaseModel):
    jobs_analyzed: int
    jobs_failed: int
    message: str


class HealthResponse(BaseModel):
    status: str = "ok"
    version: str = "0.2.0"
    timestamp: datetime


# --- Phase 2: User Profile Models ---

class GitHubRepo(BaseModel):
    name: str
    full_name: str
    description: str = ""
    url: str
    language: Optional[str] = None
    stars: int = 0
    topics: List[str] = []
    readme_text: str = ""


class UserProfile(BaseModel):
    id: str = ""
    resume_text: str = ""
    resume_filename: str = ""
    resume_uploaded_at: Optional[datetime] = None
    github_username: str = ""
    github_repos: List[GitHubRepo] = []
    github_fetched_at: Optional[datetime] = None
    created_at: Optional[datetime] = None


class JobMatch(BaseModel):
    job_id: str
    job_title: str
    company_name: str
    fit_score: float = 0.0
    fit_explanation: str = ""
    matched_skills: List[str] = []
    missing_skills: List[str] = []
    resume_relevance: float = 0.0
    github_relevance: float = 0.0


class MatchResponse(BaseModel):
    matches: List[JobMatch]
    total_matched: int
    profile_summary: str = ""
    message: str


class ProfileResponse(BaseModel):
    profile: UserProfile
    message: str


class GitHubIngestRequest(BaseModel):
    username: str
    max_repos: int = Field(default=10, ge=1, le=30)


# --- Phase 3: Application Automation Models ---

class ExperienceItem(BaseModel):
    title: str = ""
    organization: str = ""
    duration: str = ""
    bullets: List[str] = []


class ExperienceSection(BaseModel):
    section_title: str = ""
    items: List[ExperienceItem] = []


class TailoredResume(BaseModel):
    tailored_summary: str = ""
    tailored_experience: List[ExperienceSection] = []
    tailored_skills: List[str] = []
    keywords_added: List[str] = []
    changes_made: List[str] = []


class TailorRequest(BaseModel):
    job_id: str = Field(..., description="ID of the job to tailor resume for")


class TailorResponse(BaseModel):
    job_id: str
    job_title: str
    company_name: str
    resume: TailoredResume
    message: str


class CoverLetter(BaseModel):
    cover_letter: str = ""
    subject_line: str = ""
    tone_notes: str = ""
    key_points: List[str] = []


class CoverLetterRequest(BaseModel):
    job_id: str = Field(..., description="ID of the job to generate cover letter for")


class CoverLetterResponse(BaseModel):
    job_id: str
    job_title: str
    company_name: str
    letter: CoverLetter
    message: str


class TechnicalQuestion(BaseModel):
    question: str = ""
    difficulty: str = ""
    strategy: str = ""
    talking_points: List[str] = []
    pitfall: str = ""


class BehavioralQuestion(BaseModel):
    question: str = ""
    strategy: str = ""
    talking_points: List[str] = []
    pitfall: str = ""


class CultureQuestion(BaseModel):
    question: str = ""
    strategy: str = ""
    talking_points: List[str] = []


class InterviewerQuestion(BaseModel):
    question: str = ""
    why: str = ""


class WeakArea(BaseModel):
    area: str = ""
    mitigation: str = ""


class InterviewPrep(BaseModel):
    technical_questions: List[TechnicalQuestion] = []
    behavioral_questions: List[BehavioralQuestion] = []
    culture_questions: List[CultureQuestion] = []
    questions_to_ask: List[InterviewerQuestion] = []
    weak_areas: List[WeakArea] = []
    preparation_tips: List[str] = []


class InterviewPrepRequest(BaseModel):
    job_id: str = Field(..., description="ID of the job to prepare for")


class InterviewPrepResponse(BaseModel):
    job_id: str
    job_title: str
    company_name: str
    prep: InterviewPrep
    message: str
