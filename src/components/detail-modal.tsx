"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase-browser";
import { ArrowLeft, Loader2, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/status-badge";
import { formatRelativeTime } from "@/lib/format-utils";
import {
  fetchTaskDetail,
  type TaskDetailData,
  type LogAttempt,
} from "@/app/tasks/actions";
import {
  fetchDecisionDetail,
  type DecisionDetailData,
  type FeedbackEntry,
} from "@/app/decisions/actions";
import { SimpleMarkdown } from "@/components/simple-markdown";
import { TaskEditForm } from "@/components/task-edit-form";
import { DecisionEditForm } from "@/components/decision-edit-form";

// --- Shared sub-components ---

function ResultBadge({ status }: { status: LogAttempt["resultStatus"] }) {
  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    success: "default",
    failed: "destructive",
    in_progress: "secondary",
    unknown: "outline",
  };
  return (
    <Badge variant={variants[status] ?? "outline"} className="text-xs">
      {status.replace(/_/g, " ")}
    </Badge>
  );
}

function PriorityBadge({ priority }: { priority: string | null }) {
  if (!priority) return null;
  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    critical: "destructive",
    high: "default",
    medium: "secondary",
    low: "outline",
  };
  return (
    <Badge variant={variants[priority] ?? "outline"} className="text-xs">
      {priority}
    </Badge>
  );
}

// --- Navigation stack types ---

type NavItem = { type: "task"; id: string } | { type: "decision"; id: string };

// --- Task detail content ---

function TaskDetailContent({
  data,
  onNavigate,
}: {
  data: TaskDetailData;
  onNavigate: (item: NavItem) => void;
}) {
  const { entity, deps, decisions, notes, logs, priority, phase, phase_name, instructions } = data;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-sm text-muted-foreground">
            {entity.short_id}
          </span>
          <span className="text-lg font-bold">{entity.name}</span>
          <StatusBadge status={entity.status} />
          <PriorityBadge priority={priority} />
          {phase != null && (
            <span className="text-sm text-muted-foreground">
              Phase {phase}{phase_name ? `: ${phase_name}` : ""}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Updated {formatRelativeTime(entity.updated_at)}
        </p>
      </div>

      {/* Instructions */}
      {instructions && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Instructions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="whitespace-pre-wrap text-sm">{instructions}</div>
          </CardContent>
        </Card>
      )}

      {/* Dependencies */}
      {deps.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Dependencies ({deps.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {deps.map((dep) => (
                <button
                  key={dep.id}
                  onClick={() => onNavigate({ type: "task", id: dep.id })}
                  className="flex w-full items-center gap-3 rounded-md border p-2.5 text-left transition-colors hover:bg-accent"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {dep.short_id}
                  </span>
                  <span className="flex-1 text-sm font-medium">{dep.name}</span>
                  <StatusBadge status={dep.status} />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Decision References */}
      {decisions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Decision References ({decisions.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {decisions.map((dec) => (
                <button
                  key={dec.id}
                  onClick={() => onNavigate({ type: "decision", id: dec.id })}
                  className="flex w-full items-center gap-3 rounded-md border p-2.5 text-left transition-colors hover:bg-accent"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {dec.short_id}
                  </span>
                  <span className="flex-1 text-sm font-medium">
                    {dec.statement ?? dec.name}
                  </span>
                  <StatusBadge status={dec.status} />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Build Log History */}
      {logs.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              Build Log ({logs.length} {logs.length === 1 ? "attempt" : "attempts"})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {logs.map((attempt) => (
                <div
                  key={attempt.number}
                  className="rounded-md border p-3 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">
                      Attempt {attempt.number}
                    </span>
                    <ResultBadge status={attempt.resultStatus} />
                  </div>
                  {attempt.approach && (
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">
                        Approach
                      </span>
                      <SimpleMarkdown content={attempt.approach} className="mt-0.5 text-sm" />
                    </div>
                  )}
                  {attempt.result && (
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">
                        Result
                      </span>
                      <SimpleMarkdown content={attempt.result} className="mt-0.5 text-sm" />
                    </div>
                  )}
                  {attempt.details && (
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">
                        Details
                      </span>
                      <SimpleMarkdown content={attempt.details} className="mt-0.5 text-sm text-muted-foreground" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notes */}
      {notes.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Notes ({notes.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-md border p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{note.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatRelativeTime(note.created_at)}
                    </span>
                  </div>
                  {note.content && (
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {note.content}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// --- Decision detail content ---

function DecisionDetailContent({
  data,
  onNavigate,
}: {
  data: DecisionDetailData;
  onNavigate: (item: NavItem) => void;
}) {
  const { entity, statement, rationale, successCriteria, feedbackLog, constrainedTasks, notes } = data;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-sm text-muted-foreground">
            {entity.short_id}
          </span>
          <span className="text-lg font-bold">
            {statement ?? entity.name}
          </span>
          <StatusBadge status={entity.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Updated {formatRelativeTime(entity.updated_at)}
        </p>
      </div>

      {/* Rationale */}
      {rationale && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Rationale</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="whitespace-pre-wrap text-sm">{rationale}</div>
          </CardContent>
        </Card>
      )}

      {/* Success Criteria */}
      {successCriteria && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Success Criteria</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="whitespace-pre-wrap text-sm">{successCriteria}</div>
          </CardContent>
        </Card>
      )}

      {/* Constrained Tasks */}
      {constrainedTasks.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              Constrained Tasks ({constrainedTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {constrainedTasks.map((task) => (
                <button
                  key={task.id}
                  onClick={() => onNavigate({ type: "task", id: task.id })}
                  className="flex w-full items-center gap-3 rounded-md border p-2.5 text-left transition-colors hover:bg-accent"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {task.short_id}
                  </span>
                  <span className="flex-1 text-sm font-medium">
                    {task.name}
                  </span>
                  <StatusBadge status={task.status} />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Feedback Log */}
      {feedbackLog.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              Feedback ({feedbackLog.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {feedbackLog.map((entry: FeedbackEntry, idx: number) => (
                <div
                  key={idx}
                  className="rounded-md border p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      {entry.source ?? `Feedback ${idx + 1}`}
                    </span>
                    {entry.date && (
                      <span className="text-xs text-muted-foreground">
                        {entry.date}
                      </span>
                    )}
                  </div>
                  {entry.feedback && (
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {entry.feedback}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notes */}
      {notes.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Notes ({notes.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-md border p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{note.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatRelativeTime(note.created_at)}
                    </span>
                  </div>
                  {note.content && (
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {note.content}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// --- Main modal component ---

export function DetailModal({
  open,
  onOpenChange,
  initialType,
  initialId,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialType: "task" | "decision";
  initialId: string;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const [navStack, setNavStack] = useState<NavItem[]>([{ type: initialType, id: initialId }]);
  const [taskData, setTaskData] = useState<TaskDetailData | null>(null);
  const [decisionData, setDecisionData] = useState<DecisionDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const isEditingRef = useRef(false);

  const current = navStack[navStack.length - 1];

  // Reset stack and editing state when modal opens with new item
  useEffect(() => {
    if (open) {
      setNavStack([{ type: initialType, id: initialId }]);
      setIsEditing(false);
      isEditingRef.current = false;
    }
  }, [open, initialType, initialId]);

  // Fetch data when current nav item changes
  const loadData = useCallback(async () => {
    if (!current) return;
    setLoading(true);
    setError(null);
    try {
      if (current.type === "task") {
        const result = await fetchTaskDetail(current.id);
        if (result) {
          setTaskData(result);
          setDecisionData(null);
        } else {
          setError("Task not found.");
        }
      } else {
        const result = await fetchDecisionDetail(current.id);
        if (result) {
          setDecisionData(result);
          setTaskData(null);
        } else {
          setError("Decision not found.");
        }
      }
    } catch {
      setError("Failed to load details.");
    } finally {
      setLoading(false);
    }
  }, [current?.type, current?.id]);

  useEffect(() => {
    if (open && current) {
      loadData();
    }
  }, [open, loadData, current]);

  // Real-time subscription
  useEffect(() => {
    if (!open) return;
    const client = getBrowserClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel(`detail-modal-${current?.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entities",
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          if (!isEditingRef.current) {
            loadData();
          }
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [open, supabaseUrl, supabaseKey, companyId, current?.id, loadData]);

  function handleNavigate(item: NavItem) {
    setIsEditing(false);
    isEditingRef.current = false;
    setNavStack((prev) => [...prev, item]);
  }

  function handleBack() {
    setIsEditing(false);
    isEditingRef.current = false;
    setNavStack((prev) => {
      if (prev.length <= 1) return prev;
      return prev.slice(0, -1);
    });
  }

  const canGoBack = navStack.length > 1;

  // Determine if current item can be edited
  const canEdit =
    !loading &&
    !error &&
    !isEditing &&
    ((current?.type === "task" && taskData && taskData.entity.status !== "completed") ||
      (current?.type === "decision" && decisionData && decisionData.entity.status !== "active"));

  function handleEditToggle() {
    setIsEditing(true);
    isEditingRef.current = true;
  }

  function handleEditCancel() {
    setIsEditing(false);
    isEditingRef.current = false;
  }

  function handleEditSave() {
    setIsEditing(false);
    isEditingRef.current = false;
    loadData();
  }

  // Build title for dialog
  let dialogTitle = "";
  if (current?.type === "task") {
    dialogTitle = taskData ? `${taskData.entity.short_id} — ${taskData.entity.name}` : "Task Detail";
  } else {
    dialogTitle = decisionData
      ? `${decisionData.entity.short_id} — ${decisionData.statement ?? decisionData.entity.name}`
      : "Decision Detail";
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { setIsEditing(false); isEditingRef.current = false; } onOpenChange(v); }}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            {canGoBack && (
              <Button
                variant="ghost"
                size="sm"
                className="-ml-2 text-muted-foreground"
                onClick={handleBack}
              >
                <ArrowLeft className="size-4" />
              </Button>
            )}
            <DialogTitle className="flex-1 truncate">{loading ? "Loading..." : dialogTitle}</DialogTitle>
            {canEdit && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleEditToggle}
              >
                <Pencil className="size-4 mr-1" />
                Edit
              </Button>
            )}
          </div>
          <DialogDescription className="sr-only">
            {current?.type === "task" ? "Task details" : "Decision details"}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <p className="py-8 text-center text-sm text-destructive">{error}</p>
        ) : current?.type === "task" && taskData ? (
          isEditing ? (
            <TaskEditForm data={taskData} onSave={handleEditSave} onCancel={handleEditCancel} />
          ) : (
            <TaskDetailContent data={taskData} onNavigate={handleNavigate} />
          )
        ) : current?.type === "decision" && decisionData ? (
          isEditing ? (
            <DecisionEditForm data={decisionData} onSave={handleEditSave} onCancel={handleEditCancel} />
          ) : (
            <DecisionDetailContent data={decisionData} onNavigate={handleNavigate} />
          )
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
