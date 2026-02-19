"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { ArrowLeft } from "lucide-react";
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
  fetchDecisionDetail,
  type DecisionDetailData,
  type FeedbackEntry,
} from "./actions";

export function DecisionDetailClient({
  decisionDetail: initialData,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  decisionDetail: DecisionDetailData;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();
  const [data, setData] = useState(initialData);

  const reload = useCallback(async () => {
    try {
      const updated = await fetchDecisionDetail(data.entity.id);
      if (updated) setData(updated);
    } catch {
      // Ignore reload errors
    }
  }, [data.entity.id]);

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel(`decision-detail-${data.entity.id}`)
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

  const {
    entity,
    statement,
    rationale,
    successCriteria,
    feedbackLog,
    constrainedTasks,
    notes,
  } = data;

  return (
    <div className="space-y-6">
      {/* Back link + Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="mb-2 -ml-2 text-muted-foreground"
          onClick={() => router.push("/decisions")}
        >
          <ArrowLeft className="mr-1 size-4" />
          Back to Decisions
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-sm text-muted-foreground">
            {entity.short_id}
          </span>
          <h1 className="text-2xl font-bold">
            {statement ?? entity.name}
          </h1>
          <StatusBadge status={entity.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Updated {formatRelativeTime(entity.updated_at)}
        </p>
      </div>

      {/* Rationale */}
      {rationale && (
        <Card>
          <CardHeader>
            <CardTitle>Rationale</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="whitespace-pre-wrap text-sm">{rationale}</div>
          </CardContent>
        </Card>
      )}

      {/* Success Criteria */}
      {successCriteria && (
        <Card>
          <CardHeader>
            <CardTitle>Success Criteria</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="whitespace-pre-wrap text-sm">{successCriteria}</div>
          </CardContent>
        </Card>
      )}

      {/* Constrained Tasks */}
      {constrainedTasks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              Constrained Tasks ({constrainedTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {constrainedTasks.map((task) => (
                <Link
                  key={task.id}
                  href={`/tasks/${task.id}`}
                  className="flex items-center gap-3 rounded-md border p-3 transition-colors hover:bg-accent"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    {task.short_id}
                  </span>
                  <span className="flex-1 text-sm font-medium">
                    {task.name}
                  </span>
                  <StatusBadge status={task.status} />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Feedback Log */}
      {feedbackLog.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              Feedback ({feedbackLog.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {feedbackLog.map((entry: FeedbackEntry, idx: number) => (
                <div
                  key={idx}
                  className="rounded-md border p-3 space-y-1"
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
