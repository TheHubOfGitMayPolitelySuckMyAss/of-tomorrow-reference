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
  Plus,
} from "lucide-react";
import type { Entity, EntityTemplate } from "@/lib/supabase";
import { fetchEntities } from "./actions";

const PAGE_SIZE = 50;

type SortField = "name" | "status" | "created_at" | "updated_at" | "short_id";
type SortDir = "asc" | "desc";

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

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <Badge variant="outline">—</Badge>;

  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    active: "default",
    completed: "default",
    done: "default",
    pending: "secondary",
    draft: "secondary",
    in_progress: "secondary",
    failed: "destructive",
    killed: "destructive",
    rejected: "destructive",
    challenged: "outline",
    revised: "outline",
    ab_testing: "outline",
  };

  return (
    <Badge variant={variants[status] ?? "outline"}>
      {status.replace(/_/g, " ")}
    </Badge>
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

export function EntitiesClient({
  initialEntities,
  initialTotalCount,
  templates,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  initialEntities: Entity[];
  initialTotalCount: number;
  templates: EntityTemplate[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();
  const [entities, setEntities] = useState(initialEntities);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);

  // Filters
  const [templateFilter, setTemplateFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Sort
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Build template lookup
  const templateMap = useMemo(() => {
    const map = new Map<string, EntityTemplate>();
    for (const t of templates) map.set(t.id, t);
    return map;
  }, [templates]);

  // Collect unique statuses from current entities for the status filter
  const allStatuses = useMemo(() => {
    const set = new Set<string>();
    for (const e of initialEntities) {
      if (e.status) set.add(e.status);
    }
    return Array.from(set).sort();
  }, [initialEntities]);

  // Fetch entities when filters or page change
  const loadEntities = useCallback(async () => {
    setLoading(true);
    try {
      const opts = {
        templateId: templateFilter !== "all" ? templateFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      };
      const result = await fetchEntities(opts);
      setEntities(result.entities);
      setTotalCount(result.totalCount);
    } finally {
      setLoading(false);
    }
  }, [templateFilter, statusFilter, page]);

  // Reload on filter/page change (skip initial render)
  useEffect(() => {
    // Don't re-fetch on initial mount if we have initial data and no filters
    if (page === 0 && templateFilter === "all" && statusFilter === "all") return;
    loadEntities();
  }, [loadEntities]);

  // Reload when filters change — reset page
  function handleFilterChange(type: "template" | "status", value: string) {
    setPage(0);
    if (type === "template") setTemplateFilter(value);
    else setStatusFilter(value);
  }

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel("entities-list")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entities",
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          // Refresh current view on any entity change
          loadEntities();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, loadEntities]);

  // Sort — client-side on current page
  const sortedEntities = useMemo(() => {
    const copy = [...entities];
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
        case "short_id":
          aVal = a.short_id ?? "";
          bVal = b.short_id ?? "";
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
  }, [entities, sortField, sortDir]);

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
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Entities</h1>
          <p className="mt-1 text-muted-foreground">
            Browse and manage all entities across template types.
          </p>
        </div>
        <Button onClick={() => router.push("/entities/new")}>
          <Plus className="size-4 mr-1" />
          Create
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={templateFilter}
          onValueChange={(v) => handleFilterChange("template", v)}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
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
          {totalCount.toLocaleString()} {totalCount === 1 ? "entity" : "entities"}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[80px]">
                <SortButton field="short_id" currentField={sortField} currentDir={sortDir} onSort={handleSort}>
                  ID
                </SortButton>
              </TableHead>
              <TableHead>
                <SortButton field="name" currentField={sortField} currentDir={sortDir} onSort={handleSort}>
                  Name
                </SortButton>
              </TableHead>
              <TableHead className="w-[140px]">Type</TableHead>
              <TableHead className="w-[120px]">
                <SortButton field="status" currentField={sortField} currentDir={sortDir} onSort={handleSort}>
                  Status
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
            {loading && entities.length === 0 ? (
              // Loading skeleton
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                </TableRow>
              ))
            ) : sortedEntities.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  No entities found.
                </TableCell>
              </TableRow>
            ) : (
              sortedEntities.map((entity) => {
                const template = templateMap.get(entity.template_id);
                return (
                  <TableRow
                    key={entity.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/entities/${entity.id}`)}
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {entity.short_id ?? "—"}
                    </TableCell>
                    <TableCell className="font-medium">
                      {entity.name}
                    </TableCell>
                    <TableCell>
                      <span
                        className="text-xs"
                        style={template?.color ? { color: template.color } : undefined}
                      >
                        {template?.name ?? "Unknown"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={entity.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground" title={new Date(entity.created_at).toISOString()}>
                      {formatDateTime(entity.created_at)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground" title={new Date(entity.updated_at).toISOString()}>
                      {formatDateTime(entity.updated_at)}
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
