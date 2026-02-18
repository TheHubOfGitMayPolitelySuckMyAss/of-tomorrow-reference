"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Loader2,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react";
import type { Entity } from "@/lib/supabase";
import { fetchTaskEntities } from "./actions";
import type { TaskLog, LogAttempt } from "@/app/api/logs/route";

const PAGE_SIZE = 50;

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <Badge variant="outline">—</Badge>;
  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    completed: "default",
    pending: "secondary",
    in_progress: "secondary",
    failed: "destructive",
  };
  return (
    <Badge variant={variants[status] ?? "outline"}>
      {status.replace(/_/g, " ")}
    </Badge>
  );
}

function ResultBadge({ status }: { status: string }) {
  switch (status) {
    case "success":
      return (
        <Badge variant="default" className="bg-green-600 hover:bg-green-700">
          <CheckCircle2 className="size-3 mr-1" />
          Success
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="destructive">
          <XCircle className="size-3 mr-1" />
          Failed
        </Badge>
      );
    case "in_progress":
      return (
        <Badge variant="secondary">
          <Loader2 className="size-3 mr-1 animate-spin" />
          In Progress
        </Badge>
      );
    default:
      return (
        <Badge variant="outline">
          <AlertCircle className="size-3 mr-1" />
          Unknown
        </Badge>
      );
  }
}

function PriorityBadge({ priority }: { priority?: string }) {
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

function AttemptCard({ attempt }: { attempt: LogAttempt }) {
  return (
    <div className="rounded border bg-background p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Attempt {attempt.number}</span>
        <ResultBadge status={attempt.resultStatus} />
      </div>
      {attempt.approach && (
        <div className="text-sm">
          <span className="font-medium text-muted-foreground">Approach:</span>
          <div className="mt-1 whitespace-pre-wrap text-foreground/80 pl-2 border-l-2 border-muted">
            {attempt.approach}
          </div>
        </div>
      )}
      {attempt.details && (
        <div className="whitespace-pre-wrap text-foreground/70 text-xs pl-2 border-l-2 border-muted">
          {attempt.details}
        </div>
      )}
    </div>
  );
}

export function LogsClient({
  initialTasks,
  initialTotalCount,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  initialTasks: Entity[];
  initialTotalCount: number;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initialTasks);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [logData, setLogData] = useState<Map<string, TaskLog>>(new Map());
  const [loadingLogs, setLoadingLogs] = useState(true);

  // Fetch log files from API
  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch("/api/logs");
      if (!res.ok) return;
      const data = await res.json();
      const map = new Map<string, TaskLog>();
      for (const log of data.logs as TaskLog[]) {
        map.set(log.shortId, log);
      }
      setLogData(map);
    } catch {
      // Non-fatal
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // Fetch task entities
  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchTaskEntities({
        status: statusFilter !== "all" ? statusFilter : undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setTasks(result.tasks);
      setTotalCount(result.totalCount);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  // Reload on filter/page change
  useEffect(() => {
    if (page === 0 && statusFilter === "all") return;
    loadTasks();
  }, [loadTasks]);

  function handleStatusChange(value: string) {
    setPage(0);
    setStatusFilter(value);
  }

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel("logs-tasks")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entities",
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          loadTasks();
          fetchLogs();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, loadTasks, fetchLogs]);

  // Sort tasks by T-number (ascending)
  const sortedTasks = useMemo(() => {
    const copy = [...tasks];
    copy.sort((a, b) => {
      const aNum = parseInt(a.short_id?.slice(1) ?? "0", 10);
      const bNum = parseInt(b.short_id?.slice(1) ?? "0", 10);
      return aNum - bNum;
    });
    return copy;
  }, [tasks]);

  function toggleRow(id: string) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const COL_COUNT = 8;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Logs</h1>
        <p className="mt-1 text-muted-foreground">
          Task attempt history and build output logs.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={statusFilter} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="completed">completed</SelectItem>
            <SelectItem value="in_progress">in progress</SelectItem>
            <SelectItem value="pending">pending</SelectItem>
            <SelectItem value="failed">failed</SelectItem>
          </SelectContent>
        </Select>

        <div className="ml-auto text-sm text-muted-foreground">
          {loading ? <Loader2 className="inline size-4 animate-spin mr-1" /> : null}
          {totalCount.toLocaleString()} {totalCount === 1 ? "task" : "tasks"}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[32px]" />
              <TableHead className="w-[70px]">ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="w-[100px]">Priority</TableHead>
              <TableHead className="w-[110px]">Status</TableHead>
              <TableHead className="w-[90px]">Attempts</TableHead>
              <TableHead className="w-[110px]">Last Result</TableHead>
              <TableHead className="w-[130px]">Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && tasks.length === 0 ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-4" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-10" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-14" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                </TableRow>
              ))
            ) : sortedTasks.length === 0 ? (
              <TableRow>
                <TableCell colSpan={COL_COUNT} className="h-24 text-center text-muted-foreground">
                  No tasks found.
                </TableCell>
              </TableRow>
            ) : (
              sortedTasks.map((task) => {
                const shortId = task.short_id ?? "";
                const log = logData.get(shortId);
                const hasLog = log && log.attempts.length > 0;
                const isExpanded = expandedRows.has(task.id);
                const attrs = task.attributes as Record<string, unknown> | null;
                const priority = (attrs?.priority as string) ?? undefined;
                const lastAttempt = hasLog
                  ? log.attempts[log.attempts.length - 1]
                  : null;

                return (
                  <Fragment key={task.id}>
                    <TableRow
                      className={`group ${isExpanded ? "border-b-0" : ""}`}
                    >
                      <TableCell className="px-1">
                        <button
                          onClick={() => hasLog && toggleRow(task.id)}
                          className={`p-1 rounded ${hasLog ? "cursor-pointer hover:bg-accent" : "cursor-default text-muted-foreground/30"}`}
                          disabled={!hasLog}
                        >
                          {isExpanded ? (
                            <ChevronDown className="size-4" />
                          ) : (
                            <ChevronRight className="size-4" />
                          )}
                        </button>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {shortId}
                      </TableCell>
                      <TableCell>
                        <button
                          onClick={() => router.push(`/entities/${task.id}`)}
                          className="font-medium text-left hover:underline"
                        >
                          {task.name}
                        </button>
                      </TableCell>
                      <TableCell>
                        <PriorityBadge priority={priority} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={task.status} />
                      </TableCell>
                      <TableCell className="text-center text-sm text-muted-foreground">
                        {loadingLogs ? (
                          <Skeleton className="h-4 w-6 mx-auto" />
                        ) : (
                          log?.attempts.length ?? 0
                        )}
                      </TableCell>
                      <TableCell>
                        {loadingLogs ? (
                          <Skeleton className="h-5 w-16" />
                        ) : lastAttempt ? (
                          <ResultBadge status={lastAttempt.resultStatus} />
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground" title={new Date(task.updated_at).toISOString()}>
                        {formatDateTime(task.updated_at)}
                      </TableCell>
                    </TableRow>

                    {/* Expanded attempt detail row */}
                    {isExpanded && hasLog && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={COL_COUNT} className="bg-muted/30 p-4">
                          <div className="space-y-3">
                            {log.attempts.map((attempt) => (
                              <AttemptCard key={attempt.number} attempt={attempt} />
                            ))}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page + 1} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              className="inline-flex items-center rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
              disabled={page === 0 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <button
              className="inline-flex items-center rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
              disabled={page >= totalPages - 1 || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
