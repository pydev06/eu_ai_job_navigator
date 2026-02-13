-- EU-AI Job Navigator — Supabase Schema
-- Run this in the Supabase SQL Editor to set up the jobs table.

CREATE TABLE IF NOT EXISTS jobs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    company_name TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT '',
    tags JSONB NOT NULL DEFAULT '[]',
    remote BOOLEAN NOT NULL DEFAULT FALSE,
    source TEXT NOT NULL DEFAULT 'arbeitnow',
    created_at TIMESTAMPTZ,
    ingested_at TIMESTAMPTZ DEFAULT NOW(),

    -- Analysis fields
    is_analyzed BOOLEAN NOT NULL DEFAULT FALSE,
    visa_sponsorship TEXT NOT NULL DEFAULT 'unclear',
    visa_reasoning TEXT NOT NULL DEFAULT '',
    relocation_support TEXT NOT NULL DEFAULT 'unclear',
    relocation_reasoning TEXT NOT NULL DEFAULT '',
    seniority_level TEXT NOT NULL DEFAULT 'unknown',
    core_skills JSONB NOT NULL DEFAULT '[]',
    language_requirements JSONB NOT NULL DEFAULT '[]',
    analysis_model TEXT NOT NULL DEFAULT '',
    analysis_timestamp TIMESTAMPTZ,

    -- Ranking
    rank_score FLOAT NOT NULL DEFAULT 0.0
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_jobs_visa ON jobs (visa_sponsorship);
CREATE INDEX IF NOT EXISTS idx_jobs_country ON jobs (country);
CREATE INDEX IF NOT EXISTS idx_jobs_analyzed ON jobs (is_analyzed);
CREATE INDEX IF NOT EXISTS idx_jobs_rank ON jobs (rank_score DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_slug ON jobs (slug);

-- Row Level Security (enable for production)
-- ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
