"use client";

import { useState, useRef } from "react";
import {
  Upload,
  Github,
  FileText,
  CheckCircle2,
  Loader2,
  Trash2,
  X,
  Star,
  Code2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, type UserProfile } from "@/lib/api";

interface ProfilePanelProps {
  profile: UserProfile | null;
  onProfileUpdate: (profile: UserProfile) => void;
  onClose: () => void;
}

export function ProfilePanel({ profile, onProfileUpdate, onClose }: ProfilePanelProps) {
  const [uploading, setUploading] = useState(false);
  const [githubLoading, setGithubLoading] = useState(false);
  const [githubUsername, setGithubUsername] = useState(profile?.github_username || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError("");
    setMessage("");
    try {
      const result = await api.uploadResume(file);
      onProfileUpdate(result.profile);
      setMessage(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleGitHubIngest = async () => {
    if (!githubUsername.trim()) return;
    setGithubLoading(true);
    setError("");
    setMessage("");
    try {
      const result = await api.ingestGitHub(githubUsername.trim(), 10);
      onProfileUpdate(result.profile);
      setMessage(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "GitHub fetch failed");
    } finally {
      setGithubLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete all your profile data? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await api.deleteProfile();
      onProfileUpdate({
        id: "",
        resume_text: "",
        resume_filename: "",
        resume_uploaded_at: null,
        github_username: "",
        github_repos: [],
        github_fetched_at: null,
        created_at: null,
      });
      setMessage("Profile deleted.");
      setGithubUsername("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const hasResume = !!profile?.resume_text;
  const hasGitHub = !!profile?.github_repos?.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative z-10 h-full w-full max-w-lg overflow-y-auto bg-card shadow-2xl border-l border-border">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-6 py-4">
          <h2 className="text-lg font-bold">Your Profile</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-muted transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Status Messages */}
          {message && (
            <div className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-950/30 dark:text-green-300">
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Resume Section */}
          <section>
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              <FileText className="h-4 w-4" />
              Resume
            </h3>

            {hasResume ? (
              <div className="rounded-xl border border-green-200 bg-green-50/50 p-4 dark:border-green-800 dark:bg-green-950/20">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{profile?.resume_filename}</p>
                    <p className="text-xs text-muted-foreground">
                      {profile?.resume_text.length.toLocaleString()} characters extracted
                      {profile?.resume_uploaded_at && (
                        <> &middot; {new Date(profile.resume_uploaded_at).toLocaleDateString()}</>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 text-xs text-primary hover:underline"
                >
                  Replace resume
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "cursor-pointer rounded-xl border-2 border-dashed border-border p-8 text-center transition-colors hover:border-primary/50 hover:bg-muted/30",
                  uploading && "pointer-events-none opacity-60"
                )}
              >
                {uploading ? (
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                ) : (
                  <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
                )}
                <p className="mt-3 text-sm font-medium">
                  {uploading ? "Uploading..." : "Drop your resume here or click to browse"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">PDF, DOCX, or TXT (max 10MB)</p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleResumeUpload}
              className="hidden"
            />
          </section>

          {/* GitHub Section */}
          <section>
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              <Github className="h-4 w-4" />
              GitHub
            </h3>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="GitHub username"
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleGitHubIngest()}
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <button
                onClick={handleGitHubIngest}
                disabled={githubLoading || !githubUsername.trim()}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                  githubLoading || !githubUsername.trim()
                    ? "cursor-not-allowed bg-muted text-muted-foreground"
                    : "bg-foreground text-background hover:bg-foreground/90"
                )}
              >
                {githubLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Github className="h-4 w-4" />
                )}
                {githubLoading ? "Fetching..." : "Connect"}
              </button>
            </div>

            {hasGitHub && profile?.github_repos && (
              <div className="mt-4 space-y-2">
                <p className="text-xs text-muted-foreground">
                  {profile.github_repos.length} repos from @{profile.github_username}
                </p>
                {profile.github_repos.slice(0, 5).map((repo) => (
                  <div
                    key={repo.full_name}
                    className="rounded-lg border border-border bg-muted/30 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        {repo.name}
                      </a>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {repo.language && (
                          <span className="flex items-center gap-1">
                            <Code2 className="h-3 w-3" />
                            {repo.language}
                          </span>
                        )}
                        {repo.stars > 0 && (
                          <span className="flex items-center gap-1">
                            <Star className="h-3 w-3" />
                            {repo.stars}
                          </span>
                        )}
                      </div>
                    </div>
                    {repo.description && (
                      <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                        {repo.description}
                      </p>
                    )}
                    {repo.topics.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {repo.topics.slice(0, 5).map((topic) => (
                          <span
                            key={topic}
                            className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {profile.github_repos.length > 5 && (
                  <p className="text-xs text-muted-foreground text-center">
                    +{profile.github_repos.length - 5} more repos
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Delete Profile */}
          {(hasResume || hasGitHub) && (
            <section className="border-t border-border pt-6">
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/30"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Delete All My Data
              </button>
              <p className="mt-2 text-xs text-muted-foreground">
                Permanently removes your resume, GitHub data, and all vectors. GDPR compliant.
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
