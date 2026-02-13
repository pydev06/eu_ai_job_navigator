"use client";

import {
  MapPin,
  Building2,
  ExternalLink,
  Shield,
  Plane,
  Tag,
  Globe,
  Clock,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Job } from "@/lib/api";

interface JobCardProps {
  job: Job;
  onSelect: (job: Job) => void;
  onApply?: (job: Job) => void;
  isSelected: boolean;
}

function VisaBadge({ status }: { status: string }) {
  const config = {
    yes: { label: "Visa Sponsored", className: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300" },
    no: { label: "No Visa", className: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300" },
    unclear: { label: "Visa Unclear", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" },
  }[status] ?? { label: "Unknown", className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300" };

  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", config.className)}>
      <Shield className="h-3 w-3" />
      {config.label}
    </span>
  );
}

function RelocationBadge({ status }: { status: string }) {
  const config = {
    yes: { label: "Relocation", className: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300" },
    no: { label: "No Relocation", className: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400" },
    unclear: { label: "Relocation Unclear", className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" },
  }[status] ?? { label: "Unknown", className: "bg-gray-100 text-gray-800" };

  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", config.className)}>
      <Plane className="h-3 w-3" />
      {config.label}
    </span>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 70
      ? "text-green-600 dark:text-green-400"
      : score >= 40
        ? "text-amber-600 dark:text-amber-400"
        : "text-red-500 dark:text-red-400";

  return (
    <div className="flex flex-col items-center">
      <span className={cn("text-xl font-bold", color)}>{Math.round(score)}</span>
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Score</span>
    </div>
  );
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return `${Math.floor(diffDays / 30)}mo ago`;
}

export function JobCard({ job, onSelect, onApply, isSelected }: JobCardProps) {
  return (
    <div
      onClick={() => onSelect(job)}
      className={cn(
        "group cursor-pointer rounded-xl border bg-card p-5 shadow-sm transition-all hover:shadow-md",
        isSelected
          ? "border-primary ring-2 ring-primary/20"
          : "border-border hover:border-primary/30"
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="truncate text-base font-semibold group-hover:text-primary transition-colors">
              {job.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5" />
              {job.company_name}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {job.location || "Remote"}
            </span>
            {job.country && (
              <span className="inline-flex items-center gap-1">
                <Globe className="h-3.5 w-3.5" />
                {job.country}
              </span>
            )}
            {job.created_at && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {timeAgo(job.created_at)}
              </span>
            )}
          </div>
        </div>

        <div className="flex-shrink-0">
          {job.is_analyzed ? (
            <ScoreBadge score={job.rank_score} />
          ) : (
            <span className="text-xs text-muted-foreground italic">Pending</span>
          )}
        </div>
      </div>

      {job.is_analyzed && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <VisaBadge status={job.visa_sponsorship} />
          <RelocationBadge status={job.relocation_support} />
          {job.remote && (
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-medium text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
              <Globe className="h-3 w-3" />
              Remote
            </span>
          )}
          {job.seniority_level && job.seniority_level !== "unknown" && (
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground capitalize">
              {job.seniority_level}
            </span>
          )}
        </div>
      )}

      {job.core_skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.core_skills.slice(0, 6).map((skill) => (
            <span
              key={skill}
              className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-xs text-muted-foreground"
            >
              <Tag className="h-2.5 w-2.5" />
              {skill}
            </span>
          ))}
          {job.core_skills.length > 6 && (
            <span className="text-xs text-muted-foreground">
              +{job.core_skills.length - 6} more
            </span>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-end gap-3">
        {onApply && (
          <button
            onClick={(e) => { e.stopPropagation(); onApply(job); }}
            className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
          >
            <Sparkles className="h-3 w-3" />
            Apply Toolkit
          </button>
        )}
        <a
          href={job.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
        >
          View Original <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
