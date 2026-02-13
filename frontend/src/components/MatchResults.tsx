"use client";

import { useState } from "react";
import {
  Target,
  Loader2,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, type JobMatch, type MatchResponse } from "@/lib/api";

interface MatchResultsProps {
  hasProfile: boolean;
  visaFilter: string;
}

export function MatchResults({ hasProfile, visaFilter }: MatchResultsProps) {
  const [matches, setMatches] = useState<JobMatch[]>([]);
  const [profileSummary, setProfileSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [hasRun, setHasRun] = useState(false);

  const runMatching = async () => {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const result = await api.matchJobs(15, visaFilter || undefined);
      setMatches(result.matches);
      setProfileSummary(result.profile_summary);
      setMessage(result.message);
      setHasRun(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Matching failed");
    } finally {
      setLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return "text-green-600 dark:text-green-400";
    if (score >= 50) return "text-yellow-600 dark:text-yellow-400";
    if (score >= 30) return "text-orange-600 dark:text-orange-400";
    return "text-red-500 dark:text-red-400";
  };

  const getScoreBg = (score: number) => {
    if (score >= 70) return "bg-green-100 dark:bg-green-950/40";
    if (score >= 50) return "bg-yellow-100 dark:bg-yellow-950/40";
    if (score >= 30) return "bg-orange-100 dark:bg-orange-950/40";
    return "bg-red-100 dark:bg-red-950/40";
  };

  const getScoreLabel = (score: number) => {
    if (score >= 85) return "Excellent";
    if (score >= 70) return "Strong";
    if (score >= 50) return "Good";
    if (score >= 30) return "Partial";
    return "Low";
  };

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Target className="h-5 w-5 text-primary" />
          Job Matches
        </h2>
        <button
          onClick={runMatching}
          disabled={loading || !hasProfile}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
            loading || !hasProfile
              ? "cursor-not-allowed bg-muted text-muted-foreground"
              : "bg-primary text-primary-foreground hover:bg-primary/90"
          )}
          title={!hasProfile ? "Upload a resume or connect GitHub first" : "Find matching jobs"}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {loading ? "Matching..." : "Find My Matches"}
        </button>
      </div>

      {!hasProfile && !hasRun && (
        <div className="rounded-xl border border-dashed border-border p-8 text-center">
          <Target className="mx-auto h-10 w-10 text-muted-foreground/40" />
          <p className="mt-3 text-sm text-muted-foreground">
            Upload your resume or connect GitHub to find personalized job matches.
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300 mb-4">
          {error}
        </div>
      )}

      {profileSummary && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">Profile Summary</p>
          <p className="text-sm text-foreground/80">{profileSummary}</p>
        </div>
      )}

      {message && matches.length > 0 && (
        <p className="text-xs text-muted-foreground mb-3">{message}</p>
      )}

      {hasRun && matches.length === 0 && !loading && !error && (
        <div className="rounded-xl border border-dashed border-border p-8 text-center">
          <p className="text-sm text-muted-foreground">
            No matches found. Try running the pipeline first to ingest and analyze jobs.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {matches.map((match, idx) => {
          const isExpanded = expandedId === match.job_id;
          return (
            <div
              key={match.job_id}
              className="rounded-xl border border-border bg-card overflow-hidden transition-shadow hover:shadow-md"
            >
              <div
                className="flex items-center gap-4 p-4 cursor-pointer"
                onClick={() => setExpandedId(isExpanded ? null : match.job_id)}
              >
                {/* Rank */}
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold">
                  #{idx + 1}
                </div>

                {/* Score */}
                <div className={cn("flex flex-col items-center rounded-lg px-3 py-1.5", getScoreBg(match.fit_score))}>
                  <span className={cn("text-lg font-bold leading-tight", getScoreColor(match.fit_score))}>
                    {Math.round(match.fit_score)}
                  </span>
                  <span className={cn("text-[10px] font-medium", getScoreColor(match.fit_score))}>
                    {getScoreLabel(match.fit_score)}
                  </span>
                </div>

                {/* Job Info */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold truncate">{match.job_title}</h3>
                  <p className="text-xs text-muted-foreground">{match.company_name}</p>
                </div>

                {/* Expand */}
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
              </div>

              {isExpanded && (
                <div className="border-t border-border px-4 py-4 space-y-3 bg-muted/20">
                  {/* Explanation */}
                  <p className="text-sm text-foreground/80">{match.fit_explanation}</p>

                  {/* Skills */}
                  <div className="flex flex-wrap gap-4">
                    {match.matched_skills.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-green-600 dark:text-green-400 mb-1 flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Matched Skills
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {match.matched_skills.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-medium text-green-700 dark:bg-green-950/40 dark:text-green-300"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {match.missing_skills.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-red-500 dark:text-red-400 mb-1 flex items-center gap-1">
                          <XCircle className="h-3 w-3" /> Missing Skills
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {match.missing_skills.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:bg-red-950/40 dark:text-red-300"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* View Job Link */}
                  <a
                    href={`#`}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" />
                    View full job details
                  </a>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
