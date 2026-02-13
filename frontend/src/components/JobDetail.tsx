"use client";

import {
  X,
  ExternalLink,
  Shield,
  Plane,
  MapPin,
  Building2,
  Globe,
  Tag,
  Brain,
  Languages,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Job } from "@/lib/api";

interface JobDetailProps {
  job: Job | null;
  onClose: () => void;
}

function Section({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="h-4 w-4" />
        {title}
      </h3>
      {children}
    </div>
  );
}

function ReasoningBlock({ label, status, reasoning }: { label: string; status: string; reasoning: string }) {
  const statusColors = {
    yes: "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/30",
    no: "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30",
    unclear: "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30",
  }[status] ?? "border-border bg-muted";

  const statusLabel = {
    yes: "Yes",
    no: "No",
    unclear: "Unclear",
  }[status] ?? "Unknown";

  return (
    <div className={cn("rounded-lg border p-4", statusColors)}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-sm font-bold capitalize">{statusLabel}</span>
      </div>
      {reasoning && (
        <p className="text-sm text-muted-foreground leading-relaxed">{reasoning}</p>
      )}
    </div>
  );
}

export function JobDetail({ job, onClose }: JobDetailProps) {
  if (!job) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/30 backdrop-blur-sm">
      <div className="h-full w-full max-w-2xl overflow-y-auto bg-card shadow-2xl border-l border-border">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-card/95 backdrop-blur-sm p-6">
          <div className="min-w-0">
            <h2 className="text-xl font-bold leading-tight">{job.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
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
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-muted transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Score */}
          {job.is_analyzed && (
            <div className="flex items-center gap-4 rounded-xl bg-muted p-4">
              <div className="text-center">
                <span className={cn(
                  "text-3xl font-bold",
                  job.rank_score >= 70 ? "text-green-600 dark:text-green-400" :
                  job.rank_score >= 40 ? "text-amber-600 dark:text-amber-400" :
                  "text-red-500 dark:text-red-400"
                )}>
                  {Math.round(job.rank_score)}
                </span>
                <span className="text-sm text-muted-foreground">/100</span>
              </div>
              <div>
                <p className="text-sm font-medium">Match Score</p>
                <p className="text-xs text-muted-foreground">
                  Based on visa likelihood, relocation support, and job signals
                </p>
              </div>
            </div>
          )}

          {/* Visa & Relocation Analysis */}
          {job.is_analyzed && (
            <Section title="AI Analysis" icon={Brain}>
              <div className="space-y-3">
                <ReasoningBlock
                  label="Visa Sponsorship"
                  status={job.visa_sponsorship}
                  reasoning={job.visa_reasoning}
                />
                <ReasoningBlock
                  label="Relocation Support"
                  status={job.relocation_support}
                  reasoning={job.relocation_reasoning}
                />
              </div>
            </Section>
          )}

          {/* Skills */}
          {job.core_skills.length > 0 && (
            <Section title="Required Skills" icon={Tag}>
              <div className="flex flex-wrap gap-2">
                {job.core_skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </Section>
          )}

          {/* Language Requirements */}
          {job.language_requirements.length > 0 && (
            <Section title="Language Requirements" icon={Languages}>
              <div className="flex flex-wrap gap-2">
                {job.language_requirements.map((lang) => (
                  <span
                    key={lang}
                    className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium"
                  >
                    {lang}
                  </span>
                ))}
              </div>
            </Section>
          )}

          {/* Tags */}
          {job.tags.length > 0 && (
            <Section title="Tags" icon={Tag}>
              <div className="flex flex-wrap gap-2">
                {job.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-muted px-2.5 py-1 text-xs text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </Section>
          )}

          {/* Description */}
          <Section title="Job Description" icon={Clock}>
            <div
              className="prose prose-sm max-w-none dark:prose-invert text-sm leading-relaxed"
              dangerouslySetInnerHTML={{ __html: job.description }}
            />
          </Section>

          {/* Analysis metadata */}
          {job.is_analyzed && job.analysis_model && (
            <div className="rounded-lg border border-border bg-muted/50 p-4 text-xs text-muted-foreground">
              <p>Analyzed by: <span className="font-mono">{job.analysis_model}</span></p>
              {job.analysis_timestamp && (
                <p>Analyzed at: {new Date(job.analysis_timestamp).toLocaleString()}</p>
              )}
            </div>
          )}

          {/* Action */}
          <a
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            View Original Posting <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
