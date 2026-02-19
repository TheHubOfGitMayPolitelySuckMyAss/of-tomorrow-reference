"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { getBrowserClient } from "@/lib/supabase-browser";
import Link from "next/link";
import { DetailModal } from "@/components/detail-modal";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ListChecks,
  Loader2,
  ScrollText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Activity,
  Percent,
  HeartPulse,
  Cloud,
  CloudOff,
  RefreshCw,
} from "lucide-react";
import type { DashboardData, LogEntry } from "./actions";
import { fetchDashboardData, triggerSync } from "./actions";
import { StatusBadge } from "@/components/status-badge";
import { formatRelativeTime } from "@/lib/format-utils";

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

function SyncIndicator({
  lastSyncTime,
  onSync,
  syncing,
}: {
  lastSyncTime: number | null;
  onSync: () => void;
  syncing: boolean;
}) {
  const isStale = lastSyncTime
    ? Date.now() - lastSyncTime > 5 * 60 * 1000 // stale after 5 minutes
    : true;

  return (
    <button
      onClick={onSync}
      disabled={syncing}
      className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors hover:bg-muted/50 disabled:opacity-50"
      title={lastSyncTime ? `Last synced ${new Date(lastSyncTime).toLocaleTimeString()}` : "Not synced yet"}
    >
      {syncing ? (
        <RefreshCw className="size-4 animate-spin text-muted-foreground" />
      ) : isStale ? (
        <CloudOff className="size-4 text-destructive" />
      ) : (
        <Cloud className="size-4 text-green-500" />
      )}
      <span className="text-muted-foreground">
        {syncing
          ? "Syncing..."
          : lastSyncTime
            ? formatRelativeTime(lastSyncTime)
            : "Not synced"}
      </span>
    </button>
  );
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

  // Sync state
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(Date.now());
  const [syncing, setSyncing] = useState(false);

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

  const handleSync = useCallback(async () => {
    setSyncing(true);
    try {
      await triggerSync();
      setLastSyncTime(Date.now());
      refreshData();
    } catch {
      // sync failed — leave stale indicator
    } finally {
      setSyncing(false);
    }
  }, [refreshData]);

  // Fetch recent logs from API
  useEffect(() => {
    async function fetchLogs() {
      try {
        const res = await fetch("/api/logs");
        const json = await res.json();
        const allLogs = json.logs ?? [];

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
        // not available
      }
    }
    fetchTestHealth();
  }, []);

  // Real-time subscription for entity changes
  useEffect(() => {
    const client = getBrowserClient(supabaseUrl, supabaseKey);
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
      {/* Header with sync indicator */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="mt-1 text-muted-foreground">
            Task progress and build activity overview.
          </p>
        </div>
        <SyncIndicator
          lastSyncTime={lastSyncTime}
          onSync={handleSync}
          syncing={syncing}
        />
      </div>

      {/* Summary cards — single row on desktop, all clickable */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <Link href="/tasks" className="block">
          <Card className="transition-colors hover:bg-muted/50 cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <ListChecks className="size-4" />
                Total Tasks
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums">{taskCounts.total}</CardTitle>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/tasks?status=in_progress" className="block">
          <Card className="transition-colors hover:bg-muted/50 cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <Activity className="size-4" />
                In Progress
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums">{taskCounts.in_progress}</CardTitle>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/tasks?status=failed" className="block">
          <Card className="transition-colors hover:bg-muted/50 cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <XCircle className="size-4" />
                Failed
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums text-destructive">{taskCounts.failed}</CardTitle>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/tasks?status=completed" className="block">
          <Card className="transition-colors hover:bg-muted/50 cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2">
                <CheckCircle2 className="size-4" />
                Completed
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums">{taskCounts.completed}</CardTitle>
            </CardHeader>
          </Card>
        </Link>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Percent className="size-4" />
              Completion
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{completionPct}%</CardTitle>
          </CardHeader>
        </Card>

        <Link href="/tests" className="block">
          <Card className="transition-colors hover:bg-muted/50 cursor-pointer h-full">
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
                  : <span className="text-muted-foreground text-lg">&mdash;</span>
                }
              </CardTitle>
            </CardHeader>
          </Card>
        </Link>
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
            <CardDescription>Challenged, A/B testing, or unlinked decisions</CardDescription>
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
