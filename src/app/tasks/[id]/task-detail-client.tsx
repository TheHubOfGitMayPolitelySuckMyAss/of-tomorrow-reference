"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatRelativeTime } from "@/lib/format-utils";
import {
  fetchTaskDetail,
  type TaskDetailData,
  type LogAttempt,
} from "./actions";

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

export function TaskDetailClient({
  taskDetail: initialData,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  taskDetail: TaskDetailData;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();
  const [data, setData] = useState(initialData);

  const reload = useCallback(async () => {
    try {
      const updated = await fetchTaskDetail(data.entity.id);
      if (updated) setData(updated);
    } catch {
      // Ignore reload errors
    }
  }, [data.entity.id]);

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel(`task-detail-${data.entity.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entities",
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          reload();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, data.entity.id, reload]);

  const { entity, deps, decisions, notes, logs, priority, phase, phase_name, instructions } = data;

  return (
    <div className="space-y-6">
      {/* Back link + Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="mb-2 -ml-2 text-muted-foreground"
          onClick={() => router.push("/tasks")}
        >
          <ArrowLeft className="mr-1 size-4" />
          Back to Tasks
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-sm text-muted-foreground">
            {entity.short_id}
          </span>
          <h1 className="text-2xl font-bold">{entity.name}</h1>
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
          <CardHeader>
            <CardTitle>Instructions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="whitespace-pre-wrap text-sm">{instructions}</div>
          </CardContent>
        </Card>
      )}

      {/* Dependencies */}
      {deps.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Dependencies ({deps.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {deps.map((dep) => (
                <Link
                  key={dep.id}
                  href={`/tasks/${dep.id}`}
                  className="flex items-center gap-3 rounded-md border p-3 transition-colors hover:bg-accent"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {dep.short_id}
                  </span>
                  <span className="flex-1 text-sm font-medium">{dep.name}</span>
                  <StatusBadge status={dep.status} />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Decision References */}
      {decisions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Decision References ({decisions.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {decisions.map((dec) => (
                <Link
                  key={dec.id}
                  href={`/decisions/${dec.id}`}
                  className="flex items-center gap-3 rounded-md border p-3 transition-colors hover:bg-accent"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {dec.short_id}
                  </span>
                  <span className="flex-1 text-sm font-medium">
                    {dec.statement ?? dec.name}
                  </span>
                  <StatusBadge status={dec.status} />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Build Log History */}
      {logs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Build Log ({logs.length} {logs.length === 1 ? "attempt" : "attempts"})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {logs.map((attempt) => (
                <div
                  key={attempt.number}
                  className="rounded-md border p-4 space-y-2"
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
                      <p className="mt-0.5 whitespace-pre-wrap text-sm">
                        {attempt.approach}
                      </p>
                    </div>
                  )}
                  {attempt.result && (
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">
                        Result
                      </span>
                      <p className="mt-0.5 text-sm">{attempt.result}</p>
                    </div>
                  )}
                  {attempt.details && (
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">
                        Details
                      </span>
                      <p className="mt-0.5 whitespace-pre-wrap text-sm text-muted-foreground">
                        {attempt.details}
                      </p>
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
          <CardHeader>
            <CardTitle>Notes ({notes.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-md border p-3 space-y-1"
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
