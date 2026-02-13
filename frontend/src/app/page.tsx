"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Filter,
  Play,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Compass,
  User,
  Briefcase,
  Target,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, type Job, type JobStats, type JobListResponse, type UserProfile } from "@/lib/api";
import { StatsCards } from "@/components/StatsCards";
import { JobCard } from "@/components/JobCard";
import { JobDetail } from "@/components/JobDetail";
import { ProfilePanel } from "@/components/ProfilePanel";
import { MatchResults } from "@/components/MatchResults";
import { ApplicationToolkit } from "@/components/ApplicationToolkit";

type VisaFilter = "" | "yes" | "no" | "unclear";
type ActiveTab = "jobs" | "matches";

export default function Home() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [stats, setStats] = useState<JobStats | null>(null);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [pipelineMessage, setPipelineMessage] = useState("");
  const [page, setPage] = useState(1);
  const [totalJobs, setTotalJobs] = useState(0);
  const [visaFilter, setVisaFilter] = useState<VisaFilter>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<ActiveTab>("jobs");
  const [showProfile, setShowProfile] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [applyJob, setApplyJob] = useState<Job | null>(null);
  const pageSize = 20;

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getJobs({
        page,
        page_size: pageSize,
        visa_filter: visaFilter || undefined,
        sort_by: "rank_score",
      });
      setJobs(data.jobs);
      setTotalJobs(data.total);
    } catch (err) {
      console.error("Failed to fetch jobs:", err);
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [page, visaFilter]);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const data = await api.getStats();
      setStats(data);
    } catch (err) {
      console.error("Failed to fetch stats:", err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      const data = await api.getProfile();
      setProfile(data.profile);
    } catch (err) {
      console.error("Failed to fetch profile:", err);
    }
  }, []);

  useEffect(() => {
    fetchJobs();
    fetchStats();
    fetchProfile();
  }, [fetchJobs, fetchStats, fetchProfile]);

  const runPipeline = async () => {
    setPipelineRunning(true);
    setPipelineMessage("Running pipeline: Ingesting jobs...");
    try {
      const result = await api.runPipeline(2);
      setPipelineMessage(
        `Done! ${result.ingestion.jobs_new} new jobs, ${result.analysis.jobs_analyzed} analyzed, ${result.ranking.jobs_ranked} ranked.`
      );
      await fetchJobs();
      await fetchStats();
    } catch (err) {
      setPipelineMessage(`Pipeline failed: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setPipelineRunning(false);
      setTimeout(() => setPipelineMessage(""), 8000);
    }
  };

  const filteredJobs = searchQuery
    ? jobs.filter(
        (j) =>
          j.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          j.company_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          j.location.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : jobs;

  const totalPages = Math.ceil(totalJobs / pageSize);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Compass className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">EU-AI Job Navigator</h1>
              <p className="text-xs text-muted-foreground">Visa-Sponsored Edition</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowProfile(true)}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                profile?.resume_text || profile?.github_repos?.length
                  ? "border-green-300 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-800 dark:bg-green-950/30 dark:text-green-300"
                  : "border-border bg-card text-muted-foreground hover:bg-muted"
              )}
            >
              <User className="h-4 w-4" />
              Profile
            </button>
            <button
              onClick={runPipeline}
              disabled={pipelineRunning}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                pipelineRunning
                  ? "cursor-not-allowed bg-muted text-muted-foreground"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              )}
            >
              {pipelineRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {pipelineRunning ? "Running..." : "Run Pipeline"}
            </button>
          </div>
        </div>

        {pipelineMessage && (
          <div className={cn(
            "mx-auto max-w-7xl px-4 pb-3 sm:px-6",
          )}>
            <div className={cn(
              "rounded-lg px-4 py-2 text-sm",
              pipelineRunning
                ? "bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300"
                : pipelineMessage.includes("failed")
                  ? "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300"
                  : "bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-300"
            )}>
              {pipelineMessage}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Stats */}
        <StatsCards stats={stats} loading={statsLoading} />

        {/* Tab Navigation */}
        <div className="mt-6 flex items-center gap-1 border-b border-border">
          <button
            onClick={() => setActiveTab("jobs")}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === "jobs"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Briefcase className="h-4 w-4" />
            All Jobs
          </button>
          <button
            onClick={() => setActiveTab("matches")}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              activeTab === "matches"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Target className="h-4 w-4" />
            My Matches
            {profile?.resume_text || profile?.github_repos?.length ? (
              <span className="ml-1 h-2 w-2 rounded-full bg-green-500" />
            ) : null}
          </button>
        </div>

        {/* Matches Tab */}
        {activeTab === "matches" && (
          <MatchResults
            hasProfile={!!(profile?.resume_text || profile?.github_repos?.length)}
            visaFilter={visaFilter}
          />
        )}

        {/* Jobs Tab */}
        {activeTab === "jobs" && (
        <>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search jobs, companies, locations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-border bg-card py-2.5 pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Visa:</span>
            {(["", "yes", "unclear", "no"] as VisaFilter[]).map((filter) => (
              <button
                key={filter}
                onClick={() => {
                  setVisaFilter(filter);
                  setPage(1);
                }}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  visaFilter === filter
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-accent"
                )}
              >
                {filter === "" ? "All" : filter === "yes" ? "Sponsored" : filter === "unclear" ? "Unclear" : "No Visa"}
              </button>
            ))}
          </div>
        </div>

        {/* Job List */}
        <div className="mt-6 space-y-3">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-32 animate-pulse rounded-xl border border-border bg-card" />
              ))}
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
              <Compass className="h-12 w-12 text-muted-foreground/40" />
              <h3 className="mt-4 text-lg font-semibold">No jobs found</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {stats?.total === 0
                  ? "Click \"Run Pipeline\" to fetch and analyze EU tech jobs."
                  : "Try adjusting your filters or search query."}
              </p>
            </div>
          ) : (
            filteredJobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onSelect={setSelectedJob}
                onApply={setApplyJob}
                isSelected={selectedJob?.id === job.id}
              />
            ))
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalJobs)} of {totalJobs} jobs
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-50"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
        </>
        )}
      </main>

      {/* Job Detail Slide-over */}
      {selectedJob && (
        <JobDetail job={selectedJob} onClose={() => setSelectedJob(null)} />
      )}

      {/* Profile Panel Slide-over */}
      {showProfile && (
        <ProfilePanel
          profile={profile}
          onProfileUpdate={(p) => setProfile(p)}
          onClose={() => setShowProfile(false)}
        />
      )}

      {/* Application Toolkit Slide-over */}
      {applyJob && (
        <ApplicationToolkit
          jobId={applyJob.id}
          jobTitle={applyJob.title}
          companyName={applyJob.company_name}
          onClose={() => setApplyJob(null)}
        />
      )}
    </div>
  );
}
