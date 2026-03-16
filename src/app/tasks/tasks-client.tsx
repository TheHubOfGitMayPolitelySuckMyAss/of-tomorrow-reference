"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getBrowserClient } from "@/lib/supabase-browser";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import { Button } from "@/components/ui/button";
import { Loader2, Plus, FileUp } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { formatRelativeTime } from "@/lib/format-utils";
import { DetailModal } from "@/components/detail-modal";
import { AddTaskModal } from "./add-task-modal";
import { BulkAddModal } from "./bulk-add-modal";
import { fetchTasks, type TaskWithDeps } from "./actions";

const PAGE_SIZE = 50;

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

function DepBadges({ deps }: { deps: TaskWithDeps["deps"] }) {
  if (deps.length === 0) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <TooltipProvider>
      <div className="flex flex-wrap gap-1">
        {deps.map((dep) => (
          <Tooltip key={dep.id}>
            <TooltipTrigger asChild>
              <Badge
                variant={dep.status === "completed" ? "default" : "outline"}
                className="text-xs font-mono"
              >
                {dep.short_id}
              </Badge>
            </TooltipTrigger>
            <TooltipContent side="top">
              <p>{dep.short_id}: {dep.name}</p>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}

export function TasksClient({
  initialTasks,
  initialTotalCount,
  initialPhases,
  initialStatusFilter,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  initialTasks: TaskWithDeps[];
  initialTotalCount: number;
  initialPhases: { phase: string; phase_name: string }[];
  initialStatusFilter?: string;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter ?? "all");
  const [phaseFilter, setPhaseFilter] = useState<string>("all");

  // Detail modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTaskId, setModalTaskId] = useState<string>("");

  // Creation modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchTasks({
        status: statusFilter !== "all" ? statusFilter : undefined,
        phase: phaseFilter !== "all" ? phaseFilter : undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setTasks(result.tasks);
      setTotalCount(result.totalCount);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, phaseFilter, page]);

  // Reload on filter/page change (skip initial load)
  useEffect(() => {
    if (page === 0 && statusFilter === "all" && phaseFilter === "all") return;
    loadTasks();
  }, [loadTasks]);

  // Real-time subscription
  useEffect(() => {
    const client = getBrowserClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel("tasks-list")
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
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, loadTasks]);

  // Sort by T-number descending
  const sortedTasks = useMemo(() => {
    const copy = [...tasks];
    copy.sort((a, b) => {
      const aNum = parseInt(a.entity.short_id?.slice(1) ?? "0", 10);
      const bNum = parseInt(b.entity.short_id?.slice(1) ?? "0", 10);
      return bNum - aNum;
    });
    return copy;
  }, [tasks]);

  function handleStatusChange(value: string) {
    setPage(0);
    setStatusFilter(value);
  }

  function handlePhaseChange(value: string) {
    setPage(0);
    setPhaseFilter(value);
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const COL_COUNT = 7;

  return (
    <div className="min-w-0 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="mt-1 text-muted-foreground">
            All tasks in this project with dependencies and status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setBulkModalOpen(true)}>
            <FileUp className="mr-1.5 size-4" />
            Bulk Add
          </Button>
          <Button size="sm" onClick={() => setAddModalOpen(true)}>
            <Plus className="mr-1.5 size-4" />
            Add Task
          </Button>
        </div>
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

        <Select value={phaseFilter} onValueChange={handlePhaseChange}>
          <SelectTrigger className="w-[220px]">
            <SelectValue placeholder="All phases" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All phases</SelectItem>
            {initialPhases.map((p) => (
              <SelectItem key={p.phase} value={p.phase}>
                Phase {p.phase}: {p.phase_name}
              </SelectItem>
            ))}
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
              <TableHead className="w-[70px]">ID</TableHead>
              <TableHead className="max-w-0">Title</TableHead>
              <TableHead className="w-[110px]">Status</TableHead>
              <TableHead className="w-[90px]">Priority</TableHead>
              <TableHead className="w-[160px]">Phase</TableHead>
              <TableHead className="w-[140px]">Deps</TableHead>
              <TableHead className="w-[120px]">Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && tasks.length === 0 ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-10" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-14" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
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
                const t = task.entity;
                return (
                  <TableRow
                    key={t.id}
                    className="cursor-pointer hover:bg-muted"
                    onClick={() => { setModalTaskId(t.id); setModalOpen(true); }}
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {t.short_id}
                    </TableCell>
                    <TableCell className="font-medium truncate max-w-0">
                      {t.name}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.status} />
                    </TableCell>
                    <TableCell>
                      <PriorityBadge priority={task.priority} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {task.phase != null ? `${task.phase}: ${task.phase_name ?? ""}` : "—"}
                    </TableCell>
                    <TableCell>
                      <DepBadges deps={task.deps} />
                    </TableCell>
                    <TableCell
                      className="text-sm text-muted-foreground"
                      title={new Date(t.updated_at).toISOString()}
                    >
                      {formatRelativeTime(t.updated_at)}
                    </TableCell>
                  </TableRow>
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

      {/* Detail Modal */}
      {modalTaskId && (
        <DetailModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          initialType="task"
          initialId={modalTaskId}
          supabaseUrl={supabaseUrl}
          supabaseKey={supabaseKey}
          companyId={companyId}
        />
      )}

      {/* Creation Modals */}
      <AddTaskModal
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        phases={initialPhases}
      />
      <BulkAddModal
        open={bulkModalOpen}
        onOpenChange={setBulkModalOpen}
      />
    </div>
  );
}
