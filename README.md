# EU-AI Job Navigator (Visa-Sponsored Edition)

An LLM-powered platform that helps international developers discover, analyze, and apply to **visa-sponsored EU tech jobs** — ethically and transparently.

## Features

### Phase 1 — MVP
- **Job Ingestion** — Fetches EU tech jobs from Arbeitnow API
- **LLM-Based Visa Classification** — Uses GPT-4o-mini to classify visa sponsorship, relocation support, seniority, skills, and language requirements with full reasoning
- **Smart Ranking** — Scores jobs (0–100) based on visa likelihood, relocation support, remote-friendliness, seniority match, and recency
- **Dashboard** — Modern Next.js UI with search, filters, pagination, and detailed job analysis views

### Phase 2 — AI Matching
- **Resume Upload** — Upload PDF, DOCX, or TXT resumes with automatic text extraction
- **GitHub Ingestion** — Connect your GitHub profile to import repos, languages, topics, and READMEs
- **RAG-Based Job Matching** — ChromaDB vector search + LLM fit scoring with skill gap analysis
- **Personalized Matches** — Fit scores (0–100) with matched/missing skills and explanations
- **Profile Summary** — LLM-generated candidate summary from resume + GitHub data
- **GDPR Compliance** — Full user data deletion (profile, vectors, uploads)

### Phase 3 — Application Automation
- **Resume Tailoring** — LLM rewrites your resume for a specific job, highlighting relevant experience and adding keywords
- **Cover Letter Generation** — Generates personalized cover letters referencing your actual experience and the company's mission
- **Interview Prep** — Produces technical, behavioral, and culture-fit questions with strategies, talking points, and pitfall warnings
- **Application Toolkit UI** — Slide-over panel with tabs for all 3 tools, accessible from any job card
- **Copy to Clipboard** — One-click copy for tailored resumes and cover letters

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python + FastAPI |
| LLM | OpenAI GPT-4o-mini |
| Database | Supabase (or local JSON fallback) |
| Vector DB | ChromaDB |
| Frontend | Next.js 16 + Tailwind CSS v4 |
| Background | Celery + Redis (optional) |
| Deployment | Docker |

## Quick Start

### Prerequisites

- Python 3.9+
- Node.js 18+
- OpenAI API key

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY

# Run the server
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
cp env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — click **"Run Pipeline"** to fetch, analyze, and rank jobs.

### Docker (Alternative)

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your API keys

docker-compose up --build
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/health` | Health check |
| GET | `/api/v1/jobs` | List jobs (paginated, filterable) |
| GET | `/api/v1/jobs/{id}` | Get single job |
| GET | `/api/v1/jobs/stats/summary` | Job count statistics |
| POST | `/api/v1/ingest` | Fetch jobs from Arbeitnow |
| POST | `/api/v1/analyze` | Run LLM analysis on unanalyzed jobs |
| POST | `/api/v1/rank` | Rank all analyzed jobs |
| POST | `/api/v1/pipeline` | Run full pipeline (ingest → analyze → rank) |
| **Phase 2 — Profile & Matching** | | |
| GET | `/api/v1/profile` | Get user profile |
| POST | `/api/v1/profile/resume` | Upload resume (multipart form) |
| POST | `/api/v1/profile/github` | Ingest GitHub repos |
| DELETE | `/api/v1/profile` | Delete all user data (GDPR) |
| POST | `/api/v1/match` | RAG-based job matching with fit scores |
| POST | `/api/v1/vectors/index-jobs` | Index jobs into ChromaDB |
| GET | `/api/v1/vectors/stats` | Vector store statistics |
| **Phase 3 — Application Automation** | | |
| POST | `/api/v1/apply/tailor-resume` | Tailor resume for a specific job |
| POST | `/api/v1/apply/cover-letter` | Generate tailored cover letter |
| POST | `/api/v1/apply/interview-prep` | Generate interview prep materials |

## Project Structure

```
eu-ai-job-navigator/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── routes.py            # Phase 1 API endpoints
│   │   │   ├── profile_routes.py    # Phase 2 profile & matching endpoints
│   │   │   └── application_routes.py # Phase 3 application automation
│   │   ├── jobs/
│   │   │   ├── ingestion.py         # Arbeitnow API client
│   │   │   └── ranking.py           # Rule-based job ranker
│   │   ├── llm/
│   │   │   ├── analyzer.py          # GPT-4o-mini job analyzer
│   │   │   ├── application.py       # Resume tailor, cover letter, interview prep
│   │   │   └── prompts.py           # Versioned prompt templates (v2.0)
│   │   ├── rag/
│   │   │   ├── resume_parser.py     # PDF/DOCX/TXT resume parser
│   │   │   ├── github_ingestion.py  # GitHub API repo fetcher
│   │   │   ├── vectorstore.py       # ChromaDB vector store
│   │   │   ├── matching.py          # RAG matching engine
│   │   │   └── profile_store.py     # User profile storage
│   │   ├── config.py                # Settings & env vars
│   │   ├── database.py              # Supabase + local fallback
│   │   ├── models.py                # Pydantic models
│   │   └── main.py                  # FastAPI app entry
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/page.tsx             # Main dashboard (tabs: Jobs / Matches)
│   │   ├── components/
│   │   │   ├── StatsCards.tsx        # Dashboard statistics
│   │   │   ├── JobCard.tsx           # Job list card
│   │   │   ├── JobDetail.tsx         # Job detail slide-over
│   │   │   ├── ProfilePanel.tsx      # Resume upload + GitHub connect
│   │   │   ├── MatchResults.tsx      # RAG match results with scores
│   │   │   └── ApplicationToolkit.tsx # Resume tailor + cover letter + interview prep
│   │   └── lib/api.ts               # Typed API client
│   └── env.example
├── docs/
│   ├── plan.md                      # Project specification
│   └── supabase_schema.sql          # Database schema
├── docker-compose.yml
└── README.md
```

## Development Phases

- [x] **Phase 1 — MVP**: Job ingestion, visa classification, ranking, dashboard
- [x] **Phase 2 — AI Matching**: Resume upload, GitHub ingestion, RAG-based fit scoring
- [x] **Phase 3 — Application Automation**: Resume tailoring, cover letter generation, interview prep

## Architecture Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| LLM | GPT-4o-mini | Cost-effective ($0.15/1M input), fast, good at structured output |
| Prompts | Versioned files | Reproducibility, A/B testing, audit trail |
| DB Fallback | Local JSON | Zero-dependency MVP; Supabase for production |
| Ranking | Rule-based (Phase 1) | Transparent, explainable; ML-based in Phase 2 |
| Job Source | Arbeitnow API | Free, EU-focused, no scraping needed |
| Vector DB | ChromaDB | Lightweight, embedded, cosine similarity |
| Embeddings | text-embedding-3-small | Cost-effective, 1536-dim, good for semantic search |
| RAG | Vector search + LLM re-rank | Two-stage: fast retrieval then deep fit analysis |
| Application Gen | LLM with RAG context | Profile-aware, honest (never fabricates experience) |

## GDPR Compliance

- Minimal personal data storage (local files only in MVP)
- No automated job applications without explicit user approval
- **Full user data deletion** via `DELETE /api/v1/profile` (removes profile, vectors, uploads)
- All LLM analysis is transparent with reasoning
- Resume and GitHub data stored locally, never sent to third parties beyond OpenAI API

## License

MIT
