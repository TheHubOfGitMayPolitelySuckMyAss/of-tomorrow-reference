"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { DetailModal } from "@/components/detail-modal";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ListChecks,
  Loader2,
  Play,
  ScrollText,
  Lightbulb,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Activity,
  Percent,
  HeartPulse,
} from "lucide-react";
import type { DashboardData, LogEntry } from "./actions";
import { fetchDashboardData } from "./actions";
import { StatusBadge } from "@/components/status-badge";

function ResultBadge({ status }: { status: LogEntry["resultStatus"] }) {
  switch (status) {
    case "success":
      return <Badge className="bg-green-600 hover:bg-green-700 text-white">success</Badge>;
    case "failed":
      return <Badge variant="destructive">failed</Badge>;
    case "in_progress":
      return <Badge variant="secondary">in progress</Badge>;
    default:
      return <Badge variant="outline">unknown</Badge>;
  }
}

export function DashboardClient({
  initialData,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  initialData: DashboardData;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const [data, setData] = useState(initialData);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [testHealth, setTestHealth] = useState<{ total: number; passed: number; failed: number } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Decision modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDecisionId, setModalDecisionId] = useState<string>("");

  const refreshData = useCallback(() => {
    startTransition(async () => {
      try {
        const fresh = await fetchDashboardData();
        setData(fresh);
      } catch {
        // stale data is better than no data
      }
    });
  }, []);

  // Fetch recent logs from API
  useEffect(() => {
    async function fetchLogs() {
      try {
        const res = await fetch("/api/logs");
        const json = await res.json();
        const allLogs = json.logs ?? [];

        // Flatten to individual log entries (most recent attempt per task), then take last 8
        const entries: LogEntry[] = [];
        for (const log of allLogs) {
          if (log.attempts && log.attempts.length > 0) {
            const lastAttempt = log.attempts[log.attempts.length - 1];
            entries.push({
              shortId: log.shortId,
              slug: log.slug,
              title: log.title,
              approach: lastAttempt.approach,
              result: lastAttempt.result,
              resultStatus: lastAttempt.resultStatus,
            });
          }
        }

        // Sort by T-number descending (most recent first)
        entries.sort((a, b) => {
          const aNum = parseInt(a.shortId.replace("T", ""), 10);
          const bNum = parseInt(b.shortId.replace("T", ""), 10);
          return bNum - aNum;
        });

        setLogs(entries.slice(0, 8));
      } catch {
        setLogs([]);
      } finally {
        setLogsLoading(false);
      }
    }
    fetchLogs();
  }, []);

  // Fetch test health
  useEffect(() => {
    async function fetchTestHealth() {
      try {
        const res = await fetch("/api/test-health");
        if (res.ok) {
          const json = await res.json();
          setTestHealth({ total: json.total, passed: json.passed, failed: json.failed });
        }
      } catch {
        // not available yet — T068 will create this endpoint
      }
    }
    fetchTestHealth();
  }, []);

  // Real-time subscription for entity changes
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel("dashboard-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entities",
          filter: `company_id=eq.${companyId}`,
        },
        () => refreshData()
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, refreshData]);

  const { taskCounts } = data;
  const completionPct = taskCounts.total > 0
    ? Math.round((taskCounts.completed / taskCounts.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="mt-1 text-muted-foreground">
          Task progress and build activity overview.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <ListChecks className="size-4" />
              Total Tasks
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{taskCounts.total}</CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Activity className="size-4" />
              In Progress
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{taskCounts.in_progress}</CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <XCircle className="size-4" />
              Failed
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums text-destructive">{taskCounts.failed}</CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <CheckCircle2 className="size-4" />
              Completed
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{taskCounts.completed}</CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Percent className="size-4" />
              Completion
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{completionPct}%</CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <HeartPulse className="size-4" />
              Test Health
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {testHealth
                ? testHealth.failed > 0
                  ? <span className="text-destructive">{testHealth.passed}/{testHealth.total}</span>
                  : <span className="text-green-500">{testHealth.passed}/{testHealth.total}</span>
                : <span className="text-muted-foreground text-lg">—</span>
              }
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Two-column: Recent Activity + Decisions Needing Attention */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ScrollText className="size-4" />
              Recent Activity
            </CardTitle>
            <CardDescription>Latest build log entries</CardDescription>
          </CardHeader>
          <CardContent>
            {logsLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Loading logs...
              </div>
            ) : logs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No build logs yet.</p>
            ) : (
              <div className="space-y-2">
                {logs.map((log) => (
                  <div
                    key={log.shortId}
                    className="flex items-start gap-3 rounded px-2 py-1.5 -mx-2 text-sm"
                  >
                    <ResultBadge status={log.resultStatus} />
                    <span className="font-mono text-xs text-muted-foreground shrink-0 mt-0.5">
                      {log.shortId}
                    </span>
                    <span className="text-muted-foreground truncate flex-1 mt-0.5">
                      {log.approach || log.title || log.slug}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Decisions Needing Attention */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="size-4" />
              Decisions Needing Attention
            </CardTitle>
            <CardDescription>Challenged or A/B testing decisions</CardDescription>
          </CardHeader>
          <CardContent>
            {data.decisionsNeedingAttention.length === 0 ? (
              <p className="text-sm text-muted-foreground">All decisions are healthy.</p>
            ) : (
              <div className="space-y-2">
                {data.decisionsNeedingAttention.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => { setModalDecisionId(d.id); setModalOpen(true); }}
                    className="flex w-full items-start gap-3 rounded px-2 py-1.5 -mx-2 text-sm text-left hover:bg-muted/50 transition-colors"
                  >
                    <StatusBadge status={d.status} />
                    <span className="font-mono text-xs text-muted-foreground shrink-0 mt-0.5">
                      {d.shortId}
                    </span>
                    <span className="truncate flex-1 mt-0.5">
                      {d.statement || d.name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/build">
                <Play className="size-4 mr-2" />
                Start Build
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/tasks">
                <ListChecks className="size-4 mr-2" />
                View Tasks
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/decisions">
                <Lightbulb className="size-4 mr-2" />
                View Decisions
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/build">
                <Play className="size-4 mr-2" />
                View Build
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Loading indicator */}
      {isPending && (
        <div className="flex items-center justify-center py-2">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Refreshing...</span>
        </div>
      )}

      {/* Decision Detail Modal */}
      {modalDecisionId && (
        <DetailModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          initialType="decision"
          initialId={modalDecisionId}
          supabaseUrl={supabaseUrl}
          supabaseKey={supabaseKey}
          companyId={companyId}
        />
      )}
    </div>
  );
}
