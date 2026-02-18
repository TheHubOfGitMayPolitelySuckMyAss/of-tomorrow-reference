"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  ChevronLeft,
  ChevronRight,
  Loader2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import type { Process, ProcessTemplate } from "./actions";
import { fetchProcesses } from "./actions";

const PAGE_SIZE = 50;

type SortField = "name" | "status" | "completion_pct" | "created_at" | "updated_at";
type SortDir = "asc" | "desc";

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

  return (
    <Badge variant={variants[status] ?? "outline"}>
      {status.replace(/_/g, " ")}
    </Badge>
  );
}

function CompletionBar({ pct }: { pct: number | null }) {
  const value = pct ?? 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground tabular-nums">
        {Math.round(value)}%
      </span>
    </div>
  );
}

function SortButton({
  field,
  currentField,
  currentDir,
  onSort,
  children,
}: {
  field: SortField;
  currentField: SortField;
  currentDir: SortDir;
  onSort: (field: SortField) => void;
  children: React.ReactNode;
}) {
  const isActive = currentField === field;
  return (
    <button
      onClick={() => onSort(field)}
      className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
    >
      {children}
      {isActive ? (
        currentDir === "asc" ? (
          <ArrowUp className="size-3" />
        ) : (
          <ArrowDown className="size-3" />
        )
      ) : (
        <ArrowUpDown className="size-3 opacity-40" />
      )}
    </button>
  );
}

interface StepDef {
  id: string;
  name: string;
}

export function ProcessesClient({
  initialProcesses,
  initialTotalCount,
  templates,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  initialProcesses: Process[];
  initialTotalCount: number;
  templates: ProcessTemplate[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();
  const [processes, setProcesses] = useState(initialProcesses);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);

  // Filters
  const [templateFilter, setTemplateFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Sort
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Template lookup
  const templateMap = useMemo(() => {
    const map = new Map<string, ProcessTemplate>();
    for (const t of templates) map.set(t.id, t);
    return map;
  }, [templates]);

  // Collect unique statuses
  const allStatuses = useMemo(() => {
    const set = new Set<string>();
    for (const p of initialProcesses) {
      if (p.status) set.add(p.status);
    }
    return Array.from(set).sort();
  }, [initialProcesses]);

  // Get current step name from template steps
  function getCurrentStepName(process: Process): string {
    if (!process.current_step_id) return "—";
    const tmpl = templateMap.get(process.template_id);
    if (!tmpl?.steps || !Array.isArray(tmpl.steps)) return process.current_step_id;
    const step = (tmpl.steps as unknown as StepDef[]).find(
      (s) => s.id === process.current_step_id
    );
    return step?.name ?? process.current_step_id;
  }

  const loadProcesses = useCallback(async () => {
    setLoading(true);
    try {
      const opts = {
        templateId: templateFilter !== "all" ? templateFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      };
      const result = await fetchProcesses(opts);
      setProcesses(result.processes);
      setTotalCount(result.totalCount);
    } finally {
      setLoading(false);
    }
  }, [templateFilter, statusFilter, page]);

  // Reload on filter/page change
  useEffect(() => {
    if (page === 0 && templateFilter === "all" && statusFilter === "all") return;
    loadProcesses();
  }, [loadProcesses]);

  function handleFilterChange(type: "template" | "status", value: string) {
    setPage(0);
    if (type === "template") setTemplateFilter(value);
    else setStatusFilter(value);
  }

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel("processes-list")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "processes",
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          loadProcesses();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, loadProcesses]);

  // Client-side sort
  const sortedProcesses = useMemo(() => {
    const copy = [...processes];
    copy.sort((a, b) => {
      let aVal: string | number | null;
      let bVal: string | number | null;

      switch (sortField) {
        case "name":
          aVal = a.name?.toLowerCase() ?? "";
          bVal = b.name?.toLowerCase() ?? "";
          break;
        case "status":
          aVal = a.status?.toLowerCase() ?? "";
          bVal = b.status?.toLowerCase() ?? "";
          break;
        case "completion_pct":
          aVal = a.completion_pct ?? 0;
          bVal = b.completion_pct ?? 0;
          break;
        case "updated_at":
          aVal = a.updated_at;
          bVal = b.updated_at;
          break;
        case "created_at":
        default:
          aVal = a.created_at;
          bVal = b.created_at;
          break;
      }

      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [processes, sortField, sortDir]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Processes</h1>
        <p className="mt-1 text-muted-foreground">
          View and manage active workflows and process instances.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={templateFilter}
          onValueChange={(v) => handleFilterChange("template", v)}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All templates" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All templates</SelectItem>
            {templates.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(v) => handleFilterChange("status", v)}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {allStatuses.map((s) => (
              <SelectItem key={s} value={s}>
                {s.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="ml-auto text-sm text-muted-foreground">
          {loading ? (
            <Loader2 className="inline size-4 animate-spin mr-1" />
          ) : null}
          {totalCount.toLocaleString()} {totalCount === 1 ? "process" : "processes"}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <SortButton field="name" currentField={sortField} currentDir={sortDir} onSort={handleSort}>
                  Name
                </SortButton>
              </TableHead>
              <TableHead className="w-[160px]">Template</TableHead>
              <TableHead className="w-[120px]">
                <SortButton field="status" currentField={sortField} currentDir={sortDir} onSort={handleSort}>
                  Status
                </SortButton>
              </TableHead>
              <TableHead className="w-[140px]">Current Step</TableHead>
              <TableHead className="w-[160px]">
                <SortButton field="completion_pct" currentField={sortField} currentDir={sortDir} onSort={handleSort}>
                  Completion
                </SortButton>
              </TableHead>
              <TableHead className="w-[140px]">
                <SortButton field="created_at" currentField={sortField} currentDir={sortDir} onSort={handleSort}>
                  Created
                </SortButton>
              </TableHead>
              <TableHead className="w-[140px]">
                <SortButton field="updated_at" currentField={sortField} currentDir={sortDir} onSort={handleSort}>
                  Updated
                </SortButton>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && processes.length === 0 ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                </TableRow>
              ))
            ) : sortedProcesses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  No processes found.
                </TableCell>
              </TableRow>
            ) : (
              sortedProcesses.map((process) => {
                const tmpl = templateMap.get(process.template_id);
                return (
                  <TableRow
                    key={process.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/processes/${process.id}`)}
                  >
                    <TableCell className="font-medium">
                      {process.name}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {tmpl?.name ?? "Unknown"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={process.status} />
                    </TableCell>
                    <TableCell className="text-sm">
                      {getCurrentStepName(process)}
                    </TableCell>
                    <TableCell>
                      <CompletionBar pct={process.completion_pct} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground" title={new Date(process.created_at).toISOString()}>
                      {formatDateTime(process.created_at)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground" title={new Date(process.updated_at).toISOString()}>
                      {formatDateTime(process.updated_at)}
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
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="size-4 mr-1" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages - 1 || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="size-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
