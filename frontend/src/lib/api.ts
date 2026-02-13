const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface Job {
  id: string;
  slug: string;
  company_name: string;
  title: string;
  description: string;
  url: string;
  location: string;
  country: string;
  tags: string[];
  remote: boolean;
  source: string;
  created_at: string | null;
  ingested_at: string | null;
  visa_sponsorship: "yes" | "no" | "unclear";
  visa_reasoning: string;
  relocation_support: "yes" | "no" | "unclear";
  relocation_reasoning: string;
  seniority_level: string;
  core_skills: string[];
  language_requirements: string[];
  is_analyzed: boolean;
  analysis_model: string;
  analysis_timestamp: string | null;
  rank_score: number;
}

export interface JobListResponse {
  jobs: Job[];
  total: number;
  page: number;
  page_size: number;
}

export interface JobStats {
  total: number;
  analyzed: number;
  visa_sponsored: number;
}

export interface IngestionResponse {
  jobs_fetched: number;
  jobs_new: number;
  jobs_skipped: number;
  message: string;
}

export interface AnalysisResponse {
  jobs_analyzed: number;
  jobs_failed: number;
  message: string;
}

export interface PipelineResponse {
  ingestion: IngestionResponse;
  analysis: AnalysisResponse;
  ranking: { jobs_ranked: number };
  message: string;
}

async function fetchAPI<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API Error ${res.status}: ${error}`);
  }
  return res.json();
}

// --- Phase 2: Profile & Matching Types ---

export interface GitHubRepo {
  name: string;
  full_name: string;
  description: string;
  url: string;
  language: string | null;
  stars: number;
  topics: string[];
  readme_text: string;
}

export interface UserProfile {
  id: string;
  resume_text: string;
  resume_filename: string;
  resume_uploaded_at: string | null;
  github_username: string;
  github_repos: GitHubRepo[];
  github_fetched_at: string | null;
  created_at: string | null;
}

export interface ProfileResponse {
  profile: UserProfile;
  message: string;
}

export interface JobMatch {
  job_id: string;
  job_title: string;
  company_name: string;
  fit_score: number;
  fit_explanation: string;
  matched_skills: string[];
  missing_skills: string[];
  resume_relevance: number;
  github_relevance: number;
}

export interface MatchResponse {
  matches: JobMatch[];
  total_matched: number;
  profile_summary: string;
  message: string;
}

export interface VectorStats {
  job_vectors: number;
  profile_vectors: number;
}

// --- Phase 3: Application Automation Types ---

export interface ExperienceItem {
  title: string;
  organization: string;
  duration: string;
  bullets: string[];
}

export interface ExperienceSection {
  section_title: string;
  items: ExperienceItem[];
}

export interface TailoredResume {
  tailored_summary: string;
  tailored_experience: ExperienceSection[];
  tailored_skills: string[];
  keywords_added: string[];
  changes_made: string[];
}

export interface TailorResponse {
  job_id: string;
  job_title: string;
  company_name: string;
  resume: TailoredResume;
  message: string;
}

export interface CoverLetterData {
  cover_letter: string;
  subject_line: string;
  tone_notes: string;
  key_points: string[];
}

export interface CoverLetterResponse {
  job_id: string;
  job_title: string;
  company_name: string;
  letter: CoverLetterData;
  message: string;
}

export interface TechnicalQuestion {
  question: string;
  difficulty: string;
  strategy: string;
  talking_points: string[];
  pitfall: string;
}

export interface BehavioralQuestion {
  question: string;
  strategy: string;
  talking_points: string[];
  pitfall: string;
}

export interface CultureQuestion {
  question: string;
  strategy: string;
  talking_points: string[];
}

export interface InterviewerQuestion {
  question: string;
  why: string;
}

export interface WeakArea {
  area: string;
  mitigation: string;
}

export interface InterviewPrep {
  technical_questions: TechnicalQuestion[];
  behavioral_questions: BehavioralQuestion[];
  culture_questions: CultureQuestion[];
  questions_to_ask: InterviewerQuestion[];
  weak_areas: WeakArea[];
  preparation_tips: string[];
}

export interface InterviewPrepResponse {
  job_id: string;
  job_title: string;
  company_name: string;
  prep: InterviewPrep;
  message: string;
}

export const api = {
  getJobs: (params?: {
    page?: number;
    page_size?: number;
    visa_filter?: string;
    country_filter?: string;
    analyzed_only?: boolean;
    sort_by?: string;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.set("page", String(params.page));
    if (params?.page_size) searchParams.set("page_size", String(params.page_size));
    if (params?.visa_filter) searchParams.set("visa_filter", String(params.visa_filter));
    if (params?.country_filter) searchParams.set("country_filter", String(params.country_filter));
    if (params?.analyzed_only) searchParams.set("analyzed_only", "true");
    if (params?.sort_by) searchParams.set("sort_by", params.sort_by);
    const qs = searchParams.toString();
    return fetchAPI<JobListResponse>(`/jobs${qs ? `?${qs}` : ""}`);
  },

  getJob: (id: string) => fetchAPI<Job>(`/jobs/${id}`),

  getStats: () => fetchAPI<JobStats>("/jobs/stats/summary"),

  ingest: (maxPages = 3) =>
    fetchAPI<IngestionResponse>(`/ingest?max_pages=${maxPages}`, { method: "POST" }),

  analyze: (jobIds?: string[]) =>
    fetchAPI<AnalysisResponse>("/analyze", {
      method: "POST",
      body: JSON.stringify({ job_ids: jobIds || [] }),
    }),

  rank: () => fetchAPI<{ jobs_ranked: number; message: string }>("/rank", { method: "POST" }),

  runPipeline: (maxPages = 2) =>
    fetchAPI<PipelineResponse>(`/pipeline?max_pages=${maxPages}`, { method: "POST" }),

  // --- Phase 2: Profile & Matching ---

  getProfile: () => fetchAPI<ProfileResponse>("/profile"),

  uploadResume: async (file: File): Promise<ProfileResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${API_BASE}/profile/resume`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      const error = await res.text();
      throw new Error(`API Error ${res.status}: ${error}`);
    }
    return res.json();
  },

  ingestGitHub: (username: string, maxRepos = 10) =>
    fetchAPI<ProfileResponse>("/profile/github", {
      method: "POST",
      body: JSON.stringify({ username, max_repos: maxRepos }),
    }),

  matchJobs: (topK = 10, visaFilter?: string) => {
    const params = new URLSearchParams();
    params.set("top_k", String(topK));
    if (visaFilter) params.set("visa_filter", visaFilter);
    return fetchAPI<MatchResponse>(`/match?${params.toString()}`, { method: "POST" });
  },

  indexJobs: () =>
    fetchAPI<{ jobs_indexed: number; message: string }>("/vectors/index-jobs", { method: "POST" }),

  getVectorStats: () => fetchAPI<VectorStats>("/vectors/stats"),

  deleteProfile: () =>
    fetchAPI<{ deleted: boolean; message: string }>("/profile", { method: "DELETE" }),

  // --- Phase 3: Application Automation ---

  tailorResume: (jobId: string) =>
    fetchAPI<TailorResponse>("/apply/tailor-resume", {
      method: "POST",
      body: JSON.stringify({ job_id: jobId }),
    }),

  generateCoverLetter: (jobId: string) =>
    fetchAPI<CoverLetterResponse>("/apply/cover-letter", {
      method: "POST",
      body: JSON.stringify({ job_id: jobId }),
    }),

  generateInterviewPrep: (jobId: string) =>
    fetchAPI<InterviewPrepResponse>("/apply/interview-prep", {
      method: "POST",
      body: JSON.stringify({ job_id: jobId }),
    }),
};
