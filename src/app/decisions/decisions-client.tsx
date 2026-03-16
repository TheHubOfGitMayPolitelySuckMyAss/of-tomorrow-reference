"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getBrowserClient } from "@/lib/supabase-browser";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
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
import { Loader2, Plus, FileUp } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { formatRelativeTime } from "@/lib/format-utils";
import { DetailModal } from "@/components/detail-modal";
import { AddDecisionModal } from "./add-decision-modal";
import { BulkAddDecisionModal } from "./bulk-add-decision-modal";
import { fetchDecisions, type DecisionRow } from "./actions";

const PAGE_SIZE = 50;

export function DecisionsClient({
  initialDecisions,
  initialTotalCount,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  initialDecisions: DecisionRow[];
  initialTotalCount: number;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const [decisions, setDecisions] = useState(initialDecisions);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Detail modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDecisionId, setModalDecisionId] = useState<string>("");

  // Creation modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);

  const loadDecisions = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchDecisions({
        status: statusFilter !== "all" ? statusFilter : undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setDecisions(result.decisions);
      setTotalCount(result.totalCount);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  // Reload on filter/page change (skip initial load)
  useEffect(() => {
    if (page === 0 && statusFilter === "all") return;
    loadDecisions();
  }, [loadDecisions]);

  // Real-time subscription
  useEffect(() => {
    const client = getBrowserClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel("decisions-list")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entities",
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          loadDecisions();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, loadDecisions]);

  // Sort by D-number descending
  const sortedDecisions = useMemo(() => {
    const copy = [...decisions];
    copy.sort((a, b) => {
      const aNum = parseInt(a.entity.short_id?.slice(1) ?? "0", 10);
      const bNum = parseInt(b.entity.short_id?.slice(1) ?? "0", 10);
      return bNum - aNum;
    });
    return copy;
  }, [decisions]);

  function handleStatusChange(value: string) {
    setPage(0);
    setStatusFilter(value);
  }

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const COL_COUNT = 6;

  return (
    <div className="min-w-0 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Decisions</h1>
          <p className="mt-1 text-muted-foreground">
            Architectural decisions and constraints for this project.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setBulkModalOpen(true)}>
            <FileUp className="mr-1.5 size-4" />
            Bulk Add
          </Button>
          <Button size="sm" onClick={() => setAddModalOpen(true)}>
            <Plus className="mr-1.5 size-4" />
            Add Decision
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
            <SelectItem value="active">active</SelectItem>
            <SelectItem value="challenged">challenged</SelectItem>
            <SelectItem value="revised">revised</SelectItem>
            <SelectItem value="killed">killed</SelectItem>
            <SelectItem value="ab_testing">ab testing</SelectItem>
          </SelectContent>
        </Select>

        <div className="ml-auto text-sm text-muted-foreground">
          {loading ? <Loader2 className="inline size-4 animate-spin mr-1" /> : null}
          {totalCount.toLocaleString()} {totalCount === 1 ? "decision" : "decisions"}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[70px]">ID</TableHead>
              <TableHead className="max-w-0">Statement</TableHead>
              <TableHead className="w-[110px]">Status</TableHead>
              <TableHead className="w-[80px]">Tasks</TableHead>
              <TableHead className="w-[100px]">Feedback</TableHead>
              <TableHead className="w-[120px]">Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && decisions.length === 0 ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-10" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-64" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                </TableRow>
              ))
            ) : sortedDecisions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={COL_COUNT} className="h-24 text-center text-muted-foreground">
                  No decisions found.
                </TableCell>
              </TableRow>
            ) : (
              sortedDecisions.map((row) => {
                const d = row.entity;
                return (
                  <TableRow
                    key={d.id}
                    className="cursor-pointer hover:bg-muted"
                    onClick={() => { setModalDecisionId(d.id); setModalOpen(true); }}
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {d.short_id}
                    </TableCell>
                    <TableCell className="font-medium truncate max-w-0">
                      {row.statement || d.name}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={d.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.constrainedTaskCount > 0 ? row.constrainedTaskCount : "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.feedbackCount > 0 ? row.feedbackCount : "—"}
                    </TableCell>
                    <TableCell
                      className="text-sm text-muted-foreground"
                      title={new Date(d.updated_at).toISOString()}
                    >
                      {formatRelativeTime(d.updated_at)}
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

      {/* Creation Modals */}
      <AddDecisionModal
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
      />
      <BulkAddDecisionModal
        open={bulkModalOpen}
        onOpenChange={setBulkModalOpen}
      />
    </div>
  );
}
