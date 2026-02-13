"use client";

import { useState } from "react";
import {
  FileText,
  Mail,
  MessageSquare,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Sparkles,
  BookOpen,
  Target,
  HelpCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  api,
  type TailorResponse,
  type CoverLetterResponse,
  type InterviewPrepResponse,
} from "@/lib/api";

interface ApplicationToolkitProps {
  jobId: string;
  jobTitle: string;
  companyName: string;
  onClose: () => void;
}

type ActiveTool = "tailor" | "cover" | "interview";

export function ApplicationToolkit({
  jobId,
  jobTitle,
  companyName,
  onClose,
}: ApplicationToolkitProps) {
  const [activeTool, setActiveTool] = useState<ActiveTool>("tailor");
  const [tailorResult, setTailorResult] = useState<TailorResponse | null>(null);
  const [coverResult, setCoverResult] = useState<CoverLetterResponse | null>(null);
  const [interviewResult, setInterviewResult] = useState<InterviewPrepResponse | null>(null);
  const [loading, setLoading] = useState<ActiveTool | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (tool: ActiveTool) => {
    setLoading(tool);
    setError("");
    try {
      if (tool === "tailor") {
        const result = await api.tailorResume(jobId);
        setTailorResult(result);
      } else if (tool === "cover") {
        const result = await api.generateCoverLetter(jobId);
        setCoverResult(result);
      } else {
        const result = await api.generateInterviewPrep(jobId);
        setInterviewResult(result);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setLoading(null);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const tools: { key: ActiveTool; label: string; icon: typeof FileText; description: string }[] = [
    { key: "tailor", label: "Resume", icon: FileText, description: "Tailor your resume" },
    { key: "cover", label: "Cover Letter", icon: Mail, description: "Generate cover letter" },
    { key: "interview", label: "Interview Prep", icon: MessageSquare, description: "Prepare for interview" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative z-10 h-full w-full max-w-2xl overflow-y-auto bg-card shadow-2xl border-l border-border">
        {/* Header */}
        <div className="sticky top-0 z-10 border-b border-border bg-card">
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Application Toolkit
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                {jobTitle} at {companyName}
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 hover:bg-muted transition-colors text-muted-foreground"
            >
              ✕
            </button>
          </div>

          {/* Tool Tabs */}
          <div className="flex px-6 gap-1">
            {tools.map((tool) => (
              <button
                key={tool.key}
                onClick={() => setActiveTool(tool.key)}
                className={cn(
                  "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                  activeTool === tool.key
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <tool.icon className="h-4 w-4" />
                {tool.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300 mb-4">
              {error}
            </div>
          )}

          {/* Generate Button */}
          {((activeTool === "tailor" && !tailorResult) ||
            (activeTool === "cover" && !coverResult) ||
            (activeTool === "interview" && !interviewResult)) && (
            <div className="text-center py-8">
              <p className="text-sm text-muted-foreground mb-4">
                {tools.find((t) => t.key === activeTool)?.description} for this job using AI.
              </p>
              <button
                onClick={() => handleGenerate(activeTool)}
                disabled={loading !== null}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-medium transition-colors",
                  loading
                    ? "cursor-not-allowed bg-muted text-muted-foreground"
                    : "bg-primary text-primary-foreground hover:bg-primary/90"
                )}
              >
                {loading === activeTool ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {loading === activeTool ? "Generating..." : `Generate ${tools.find((t) => t.key === activeTool)?.label}`}
              </button>
            </div>
          )}

          {/* Resume Tailor Results */}
          {activeTool === "tailor" && tailorResult && (
            <TailorResults data={tailorResult} onCopy={copyToClipboard} />
          )}

          {/* Cover Letter Results */}
          {activeTool === "cover" && coverResult && (
            <CoverLetterResults data={coverResult} onCopy={copyToClipboard} />
          )}

          {/* Interview Prep Results */}
          {activeTool === "interview" && interviewResult && (
            <InterviewPrepResults data={interviewResult} />
          )}

          {/* Regenerate button */}
          {((activeTool === "tailor" && tailorResult) ||
            (activeTool === "cover" && coverResult) ||
            (activeTool === "interview" && interviewResult)) && (
            <div className="mt-6 pt-4 border-t border-border">
              <button
                onClick={() => handleGenerate(activeTool)}
                disabled={loading !== null}
                className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
              >
                {loading === activeTool ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                Regenerate
              </button>
            </div>
          )}
        </div>

        {/* Copy toast */}
        {copied && (
          <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-foreground px-4 py-2 text-sm text-background shadow-lg flex items-center gap-2">
            <Check className="h-4 w-4" /> Copied to clipboard
          </div>
        )}
      </div>
    </div>
  );
}

// --- Sub-components ---

function TailorResults({
  data,
  onCopy,
}: {
  data: TailorResponse;
  onCopy: (text: string) => void;
}) {
  const { resume } = data;

  const fullText = [
    resume.tailored_summary,
    ...resume.tailored_experience.flatMap((s) =>
      [s.section_title, ...s.items.flatMap((i) => [
        `${i.title} — ${i.organization} (${i.duration})`,
        ...i.bullets.map((b) => `• ${b}`),
      ])]
    ),
    `Skills: ${resume.tailored_skills.join(", ")}`,
  ].join("\n\n");

  return (
    <div className="space-y-5">
      {/* Summary */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Professional Summary
          </h3>
          <button onClick={() => onCopy(fullText)} className="text-xs text-primary hover:underline flex items-center gap-1">
            <Copy className="h-3 w-3" /> Copy All
          </button>
        </div>
        <p className="text-sm bg-muted/30 rounded-lg p-4 border border-border leading-relaxed">
          {resume.tailored_summary}
        </p>
      </section>

      {/* Experience */}
      {resume.tailored_experience.map((section, idx) => (
        <section key={idx}>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            {section.section_title}
          </h3>
          <div className="space-y-3">
            {section.items.map((item, i) => (
              <div key={i} className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.organization} &middot; {item.duration}</p>
                  </div>
                </div>
                <ul className="mt-2 space-y-1">
                  {item.bullets.map((bullet, b) => (
                    <li key={b} className="text-sm text-foreground/80 flex gap-2">
                      <span className="text-primary mt-1 shrink-0">•</span>
                      {bullet}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Skills */}
      {resume.tailored_skills.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            Highlighted Skills
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {resume.tailored_skills.map((skill) => (
              <span key={skill} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                {skill}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Keywords */}
      {resume.keywords_added.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            Keywords Added
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {resume.keywords_added.map((kw) => (
              <span key={kw} className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-950/40 dark:text-green-300">
                {kw}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Changes */}
      {resume.changes_made.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            Changes Made
          </h3>
          <ul className="space-y-1">
            {resume.changes_made.map((change, i) => (
              <li key={i} className="text-xs text-muted-foreground flex gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                {change}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function CoverLetterResults({
  data,
  onCopy,
}: {
  data: CoverLetterResponse;
  onCopy: (text: string) => void;
}) {
  const { letter } = data;

  return (
    <div className="space-y-5">
      {/* Subject Line */}
      <section>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">
          Subject Line
        </h3>
        <div className="flex items-center gap-2 bg-muted/30 rounded-lg px-4 py-2.5 border border-border">
          <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
          <p className="text-sm font-medium flex-1">{letter.subject_line}</p>
          <button onClick={() => onCopy(letter.subject_line)} className="text-xs text-primary hover:underline">
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Cover Letter */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Cover Letter
          </h3>
          <button onClick={() => onCopy(letter.cover_letter)} className="text-xs text-primary hover:underline flex items-center gap-1">
            <Copy className="h-3 w-3" /> Copy
          </button>
        </div>
        <div className="bg-muted/30 rounded-lg p-5 border border-border">
          {letter.cover_letter.split("\n\n").map((para, i) => (
            <p key={i} className="text-sm leading-relaxed mb-3 last:mb-0">
              {para}
            </p>
          ))}
        </div>
      </section>

      {/* Key Points */}
      {letter.key_points.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            Key Selling Points
          </h3>
          <ul className="space-y-1.5">
            {letter.key_points.map((point, i) => (
              <li key={i} className="text-sm flex gap-2">
                <Target className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                {point}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Tone Notes */}
      {letter.tone_notes && (
        <section className="rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 p-3">
          <p className="text-xs text-blue-700 dark:text-blue-300">
            <span className="font-semibold">Tone: </span>{letter.tone_notes}
          </p>
        </section>
      )}
    </div>
  );
}

function InterviewPrepResults({ data }: { data: InterviewPrepResponse }) {
  const { prep } = data;
  const [expandedQ, setExpandedQ] = useState<string | null>(null);

  const toggleQ = (id: string) => setExpandedQ(expandedQ === id ? null : id);

  const difficultyColor = (d: string) => {
    if (d.toLowerCase().includes("easy")) return "text-green-600 bg-green-100 dark:text-green-300 dark:bg-green-950/40";
    if (d.toLowerCase().includes("hard")) return "text-red-600 bg-red-100 dark:text-red-300 dark:bg-red-950/40";
    return "text-yellow-600 bg-yellow-100 dark:text-yellow-300 dark:bg-yellow-950/40";
  };

  return (
    <div className="space-y-6">
      {/* Preparation Tips */}
      {prep.preparation_tips.length > 0 && (
        <section className="rounded-xl bg-primary/5 border border-primary/20 p-4">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-2">
            <BookOpen className="h-4 w-4 text-primary" /> Preparation Tips
          </h3>
          <ul className="space-y-1">
            {prep.preparation_tips.map((tip, i) => (
              <li key={i} className="text-sm text-foreground/80 flex gap-2">
                <span className="text-primary font-bold">{i + 1}.</span> {tip}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Technical Questions */}
      {prep.technical_questions.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
            <span className="h-5 w-5 rounded bg-blue-100 dark:bg-blue-950/40 flex items-center justify-center text-xs font-bold text-blue-600 dark:text-blue-300">T</span>
            Technical Questions ({prep.technical_questions.length})
          </h3>
          <div className="space-y-2">
            {prep.technical_questions.map((q, i) => {
              const qId = `tech-${i}`;
              const isOpen = expandedQ === qId;
              return (
                <div key={qId} className="rounded-lg border border-border overflow-hidden">
                  <button
                    onClick={() => toggleQ(qId)}
                    className="w-full flex items-center gap-3 p-3 text-left hover:bg-muted/30 transition-colors"
                  >
                    <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold", difficultyColor(q.difficulty))}>
                      {q.difficulty.toUpperCase()}
                    </span>
                    <span className="text-sm font-medium flex-1">{q.question}</span>
                    {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-3 space-y-2 border-t border-border pt-2 bg-muted/10">
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground mb-1">Strategy</p>
                        <p className="text-sm">{q.strategy}</p>
                      </div>
                      {q.talking_points.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground mb-1">Talking Points</p>
                          <ul className="space-y-0.5">
                            {q.talking_points.map((tp, j) => (
                              <li key={j} className="text-sm flex gap-2">
                                <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" /> {tp}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {q.pitfall && (
                        <div className="rounded bg-red-50 dark:bg-red-950/20 px-3 py-2">
                          <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> <span className="font-semibold">Pitfall:</span> {q.pitfall}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Behavioral Questions */}
      {prep.behavioral_questions.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
            <span className="h-5 w-5 rounded bg-purple-100 dark:bg-purple-950/40 flex items-center justify-center text-xs font-bold text-purple-600 dark:text-purple-300">B</span>
            Behavioral Questions ({prep.behavioral_questions.length})
          </h3>
          <div className="space-y-2">
            {prep.behavioral_questions.map((q, i) => {
              const qId = `beh-${i}`;
              const isOpen = expandedQ === qId;
              return (
                <div key={qId} className="rounded-lg border border-border overflow-hidden">
                  <button
                    onClick={() => toggleQ(qId)}
                    className="w-full flex items-center gap-3 p-3 text-left hover:bg-muted/30 transition-colors"
                  >
                    <span className="text-sm font-medium flex-1">{q.question}</span>
                    {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-3 space-y-2 border-t border-border pt-2 bg-muted/10">
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground mb-1">Strategy (STAR)</p>
                        <p className="text-sm">{q.strategy}</p>
                      </div>
                      {q.talking_points.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground mb-1">Talking Points</p>
                          <ul className="space-y-0.5">
                            {q.talking_points.map((tp, j) => (
                              <li key={j} className="text-sm flex gap-2">
                                <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" /> {tp}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {q.pitfall && (
                        <div className="rounded bg-red-50 dark:bg-red-950/20 px-3 py-2">
                          <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> <span className="font-semibold">Pitfall:</span> {q.pitfall}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Culture Questions */}
      {prep.culture_questions.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
            <span className="h-5 w-5 rounded bg-green-100 dark:bg-green-950/40 flex items-center justify-center text-xs font-bold text-green-600 dark:text-green-300">C</span>
            Culture & Motivation ({prep.culture_questions.length})
          </h3>
          <div className="space-y-2">
            {prep.culture_questions.map((q, i) => {
              const qId = `cul-${i}`;
              const isOpen = expandedQ === qId;
              return (
                <div key={qId} className="rounded-lg border border-border overflow-hidden">
                  <button
                    onClick={() => toggleQ(qId)}
                    className="w-full flex items-center gap-3 p-3 text-left hover:bg-muted/30 transition-colors"
                  >
                    <span className="text-sm font-medium flex-1">{q.question}</span>
                    {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-3 space-y-2 border-t border-border pt-2 bg-muted/10">
                      <p className="text-sm">{q.strategy}</p>
                      {q.talking_points.length > 0 && (
                        <ul className="space-y-0.5">
                          {q.talking_points.map((tp, j) => (
                            <li key={j} className="text-sm flex gap-2">
                              <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" /> {tp}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Questions to Ask */}
      {prep.questions_to_ask.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
            <HelpCircle className="h-4 w-4" />
            Questions to Ask Them
          </h3>
          <div className="space-y-2">
            {prep.questions_to_ask.map((q, i) => (
              <div key={i} className="rounded-lg border border-border p-3">
                <p className="text-sm font-medium">{q.question}</p>
                <p className="text-xs text-muted-foreground mt-1">{q.why}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Weak Areas */}
      {prep.weak_areas.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-orange-500" />
            Areas to Prepare For
          </h3>
          <div className="space-y-2">
            {prep.weak_areas.map((w, i) => (
              <div key={i} className="rounded-lg border border-orange-200 dark:border-orange-800 bg-orange-50/50 dark:bg-orange-950/20 p-3">
                <p className="text-sm font-medium text-orange-700 dark:text-orange-300">{w.area}</p>
                <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">{w.mitigation}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
