"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Circle,
  CircleDot,
  Loader2,
  Pause,
  Play,
  Send,
  UserRoundCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { Process, ProcessTemplate, Entity } from "./actions";
import {
  fetchProcessDetail,
  updateProcessStatus,
  updateProcessHandoff,
} from "./actions";
import type { Json } from "@/lib/database.types";

// ── Types ────────────────────────────────────────────────────

interface StepDef {
  id: string;
  name: string;
  next: string | null;
  routing: "static" | "llm";
  routing_prompt?: string;
  entity_template?: string;
}

// ── Helpers ──────────────────────────────────────────────────

function formatDate(epochMs: number): string {
  return new Date(epochMs).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const statusVariants: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  active: "default",
  completed: "default",
  running: "default",
  pending: "secondary",
  draft: "secondary",
  paused: "secondary",
  waiting: "secondary",
  failed: "destructive",
  cancelled: "destructive",
  handed_off: "outline",
};

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <Badge variant="outline">—</Badge>;
  return (
    <Badge variant={statusVariants[status] ?? "outline"}>
      {status.replace(/_/g, " ")}
    </Badge>
  );
}

function CompletionBar({ pct }: { pct: number | null }) {
  const value = pct ?? 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      <span className="text-sm text-muted-foreground tabular-nums w-10 text-right">
        {Math.round(value)}%
      </span>
    </div>
  );
}

// ── Step Timeline ────────────────────────────────────────────

function StepTimeline({
  steps,
  currentStepId,
  stepState,
}: {
  steps: StepDef[];
  currentStepId: string | null;
  stepState: Json | null;
}) {
  const stateMap = useMemo(() => {
    if (!stepState || typeof stepState !== "object" || Array.isArray(stepState))
      return new Map<string, Record<string, Json>>();
    const map = new Map<string, Record<string, Json>>();
    for (const [key, val] of Object.entries(stepState)) {
      if (val && typeof val === "object" && !Array.isArray(val)) {
        map.set(key, val as Record<string, Json>);
      }
    }
    return map;
  }, [stepState]);

  // Determine step status
  const currentIdx = steps.findIndex((s) => s.id === currentStepId);

  return (
    <div className="space-y-0">
      {steps.map((step, idx) => {
        const state = stateMap.get(step.id);
        const isCurrent = step.id === currentStepId;
        const isCompleted = currentIdx >= 0 ? idx < currentIdx : false;
        const isPending = currentIdx >= 0 ? idx > currentIdx : idx > 0;

        return (
          <div key={step.id} className="relative">
            {/* Connector line */}
            {idx < steps.length - 1 && (
              <div
                className={`absolute left-[11px] top-[28px] w-0.5 h-[calc(100%-16px)] ${
                  isCompleted ? "bg-primary" : "bg-muted"
                }`}
              />
            )}

            <div className="flex gap-3 py-2">
              {/* Step icon */}
              <div className="mt-0.5 shrink-0">
                {isCompleted ? (
                  <Check className="size-6 text-primary" />
                ) : isCurrent ? (
                  <CircleDot className="size-6 text-primary" />
                ) : (
                  <Circle
                    className={`size-6 ${
                      isPending
                        ? "text-muted-foreground/40"
                        : "text-muted-foreground"
                    }`}
                  />
                )}
              </div>

              {/* Step content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-sm font-medium ${
                      isCurrent
                        ? "text-foreground"
                        : isPending
                          ? "text-muted-foreground/60"
                          : "text-foreground"
                    }`}
                  >
                    {step.name}
                  </span>
                  {isCurrent && (
                    <Badge variant="outline" className="text-xs">
                      Current
                    </Badge>
                  )}
                  {step.routing === "llm" && (
                    <Badge variant="secondary" className="text-xs">
                      LLM routed
                    </Badge>
                  )}
                </div>

                {/* Entity template reference */}
                {step.entity_template && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Entity: {step.entity_template.replace("tmpl_", "")}
                  </p>
                )}

                {/* Routing prompt for LLM steps */}
                {step.routing === "llm" && step.routing_prompt && (
                  <p className="text-xs text-muted-foreground/80 mt-1 italic">
                    &ldquo;{step.routing_prompt}&rdquo;
                  </p>
                )}

                {/* Step state data */}
                {state && Object.keys(state).length > 0 && (
                  <div className="mt-2 rounded border p-2">
                    {Object.entries(state).map(([key, val]) => (
                      <div key={key} className="text-xs">
                        <span className="font-medium text-muted-foreground">
                          {key.replace(/_/g, " ")}:
                        </span>{" "}
                        {typeof val === "object"
                          ? JSON.stringify(val)
                          : String(val)}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Arrow to next */}
              {step.next && idx < steps.length - 1 && (
                <ChevronRight className="size-4 mt-1 text-muted-foreground/40 shrink-0 hidden sm:block" />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Learning Loop Section ────────────────────────────────────

function ProcessLearningLoop({ process }: { process: Process }) {
  const hasAny =
    process.hypothesis ||
    process.prediction ||
    process.result ||
    process.delta ||
    process.decision;

  if (!hasAny) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Learning Loop</CardTitle>
        <CardDescription>
          Hypothesis, prediction, result, and decision cycle
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2">
          {process.hypothesis && (
            <div className="space-y-1 sm:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">
                Hypothesis
              </p>
              <p className="text-sm">{process.hypothesis}</p>
            </div>
          )}
          {process.prediction && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Prediction
              </p>
              <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {typeof process.prediction === "object"
                  ? JSON.stringify(process.prediction, null, 2)
                  : String(process.prediction)}
              </pre>
            </div>
          )}
          {process.result && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Result
              </p>
              <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {typeof process.result === "object"
                  ? JSON.stringify(process.result, null, 2)
                  : String(process.result)}
              </pre>
            </div>
          )}
          {process.delta && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Delta</p>
              <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {typeof process.delta === "object"
                  ? JSON.stringify(process.delta, null, 2)
                  : String(process.delta)}
              </pre>
            </div>
          )}
          {process.decision && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Decision
              </p>
              <Badge
                variant={
                  process.decision === "kill"
                    ? "destructive"
                    : process.decision === "scale"
                      ? "default"
                      : "secondary"
                }
              >
                {process.decision}
              </Badge>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main Component ───────────────────────────────────────────

export function ProcessDetailClient({
  process: initialProcess,
  template,
  parentEntity,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  process: Process;
  template: ProcessTemplate;
  parentEntity: Entity | null;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();
  const [process, setProcess] = useState(initialProcess);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [showHandoff, setShowHandoff] = useState(false);
  const [handoffNotes, setHandoffNotes] = useState("");
  const [handoffSubmitting, setHandoffSubmitting] = useState(false);

  const steps = useMemo(() => {
    if (!template.steps || !Array.isArray(template.steps)) return [];
    return template.steps as unknown as StepDef[];
  }, [template.steps]);

  const currentStepName = useMemo(() => {
    if (!process.current_step_id) return null;
    const step = steps.find((s) => s.id === process.current_step_id);
    return step?.name ?? process.current_step_id;
  }, [process.current_step_id, steps]);

  const feedbackLoops = useMemo(() => {
    if (!template.feedback_loops || !Array.isArray(template.feedback_loops))
      return [];
    return template.feedback_loops as string[];
  }, [template.feedback_loops]);

  const refreshData = useCallback(async () => {
    const data = await fetchProcessDetail(process.id);
    if (data) {
      setProcess(data.process);
    }
  }, [process.id]);

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel(`process-detail-${process.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "processes",
          filter: `id=eq.${process.id}`,
        },
        () => {
          refreshData();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, process.id, companyId, refreshData]);

  async function handleStatusChange(newStatus: string) {
    setStatusUpdating(true);
    setStatusError(null);

    const result = await updateProcessStatus(process.id, newStatus);

    if (!result.success) {
      setStatusError(result.error ?? "Status update failed");
    }

    setStatusUpdating(false);
  }

  async function handleHandoff() {
    if (!handoffNotes.trim()) return;
    setHandoffSubmitting(true);
    setStatusError(null);

    const result = await updateProcessHandoff(process.id, handoffNotes.trim());

    if (!result.success) {
      setStatusError(result.error ?? "Handoff failed");
    } else {
      setShowHandoff(false);
      setHandoffNotes("");
    }

    setHandoffSubmitting(false);
  }

  const isTerminal =
    process.status === "completed" ||
    process.status === "failed" ||
    process.status === "cancelled";

  return (
    <div className="space-y-6">
      {/* Back link + Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="mb-2 -ml-2"
          onClick={() => router.push("/processes")}
        >
          <ArrowLeft className="size-4 mr-1" />
          Processes
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">{process.name}</h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{template.name}</span>
              <span>&middot;</span>
              <span>v{process.template_version}</span>
              <span>&middot;</span>
              <span title={new Date(process.created_at).toISOString()}>
                Created {formatDate(process.created_at)}
              </span>
              <span>&middot;</span>
              <span title={new Date(process.updated_at).toISOString()}>
                Updated {formatDateTime(process.updated_at)}
              </span>
            </div>
          </div>

          {/* Status + actions */}
          <div className="flex items-center gap-2">
            <StatusBadge status={process.status} />
            {!isTerminal && (
              <>
                {process.status === "paused" ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleStatusChange("running")}
                    disabled={statusUpdating}
                  >
                    {statusUpdating ? (
                      <Loader2 className="size-4 mr-1 animate-spin" />
                    ) : (
                      <Play className="size-4 mr-1" />
                    )}
                    Resume
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleStatusChange("paused")}
                    disabled={statusUpdating}
                  >
                    {statusUpdating ? (
                      <Loader2 className="size-4 mr-1 animate-spin" />
                    ) : (
                      <Pause className="size-4 mr-1" />
                    )}
                    Pause
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowHandoff(!showHandoff)}
                  disabled={statusUpdating}
                >
                  <UserRoundCheck className="size-4 mr-1" />
                  Hand Off
                </Button>
              </>
            )}
          </div>
        </div>
        {statusError && (
          <p className="text-sm text-destructive mt-2">{statusError}</p>
        )}
      </div>

      {/* Handoff form */}
      {showHandoff && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Hand Off Process</CardTitle>
            <CardDescription>
              Add notes for the next handler and mark as handed off.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Textarea
                placeholder="Handoff notes — context for the next handler..."
                value={handoffNotes}
                onChange={(e) => setHandoffNotes(e.target.value)}
                className="min-h-[80px] resize-none"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={handleHandoff}
                disabled={handoffSubmitting || !handoffNotes.trim()}
                className="shrink-0 self-end"
              >
                {handoffSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Completion bar */}
      <CompletionBar pct={process.completion_pct} />

      <Separator />

      {/* Main content — two columns on desktop */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column (2/3) */}
        <div className="space-y-6 lg:col-span-2">
          {/* Steps */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Steps</CardTitle>
              <CardDescription>
                {currentStepName
                  ? `Currently at: ${currentStepName}`
                  : "No active step"}
                {steps.length > 0 && ` — ${steps.length} steps total`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {steps.length > 0 ? (
                <StepTimeline
                  steps={steps}
                  currentStepId={process.current_step_id}
                  stepState={process.step_state}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  No steps defined in template.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Learning Loop */}
          <ProcessLearningLoop process={process} />

          {/* Handoff Notes (if any) */}
          {process.handoff_notes && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Handoff Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">
                  {process.handoff_notes}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column (1/3) */}
        <div className="space-y-6">
          {/* Details */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <dt className="text-xs font-medium text-muted-foreground">
                  Template
                </dt>
                <dd>{template.name}</dd>

                {template.description && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Description
                    </dt>
                    <dd className="text-muted-foreground">
                      {template.description}
                    </dd>
                  </>
                )}

                {template.purpose && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Purpose
                    </dt>
                    <dd className="text-muted-foreground">{template.purpose}</dd>
                  </>
                )}

                <dt className="text-xs font-medium text-muted-foreground">
                  Version
                </dt>
                <dd>{process.template_version}</dd>

                <dt className="text-xs font-medium text-muted-foreground">
                  SOP
                </dt>
                <dd>
                  {template.is_sop ? (
                    <Badge variant="default" className="text-xs">
                      Yes — confidence {template.sop_confidence ?? "N/A"}
                    </Badge>
                  ) : (
                    "No"
                  )}
                </dd>

                {parentEntity && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Parent Entity
                    </dt>
                    <dd>
                      <Link
                        href={`/entities/${parentEntity.id}`}
                        className="text-primary hover:underline"
                      >
                        {parentEntity.short_id && (
                          <span className="font-mono text-xs mr-1">
                            {parentEntity.short_id}
                          </span>
                        )}
                        {parentEntity.name}
                      </Link>
                    </dd>
                  </>
                )}

                {process.started_at && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Started
                    </dt>
                    <dd>{formatDateTime(process.started_at)}</dd>
                  </>
                )}

                {process.completed_at && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Completed
                    </dt>
                    <dd>{formatDateTime(process.completed_at)}</dd>
                  </>
                )}
              </dl>
            </CardContent>
          </Card>

          {/* Feedback Loops */}
          {feedbackLoops.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Feedback Loops</CardTitle>
                <CardDescription>
                  Loops attached to this process template
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {feedbackLoops.map((loop) => (
                    <div key={loop} className="text-sm">
                      <Badge variant="outline" className="text-xs">
                        {loop.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Guardrails */}
          {template.default_guardrails &&
            typeof template.default_guardrails === "object" &&
            Object.keys(template.default_guardrails).length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Default Guardrails</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                    {JSON.stringify(template.default_guardrails, null, 2)}
                  </pre>
                </CardContent>
              </Card>
            )}
        </div>
      </div>
    </div>
  );
}
