"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Box,
  Workflow,
  Search,
  TrendingUp,
  Activity,
  BarChart3,
  Loader2,
  FlaskConical,
  ListChecks,
} from "lucide-react";
import type {
  DashboardData,
  EntityCountByTemplate,
  StatusCount,
  Entity,
  Process,
  ProcessTemplate,
  StockAndFlow,
} from "./actions";
import { fetchDashboardData, searchEntities } from "./actions";
import type { EntityTemplate } from "@/lib/supabase";

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatRelativeTime(epochMs: number): string {
  const diff = Date.now() - epochMs;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(epochMs).toLocaleDateString("en-US", { month: "short", day: "numeric" });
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
    executing: "secondary",
    hypothesis: "secondary",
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

function StatusBar({ counts, total }: { counts: StatusCount[]; total: number }) {
  if (total === 0) return <div className="text-sm text-muted-foreground">No data</div>;

  const colors: Record<string, string> = {
    active: "bg-green-500",
    completed: "bg-green-600",
    done: "bg-green-600",
    pending: "bg-zinc-500",
    draft: "bg-zinc-400",
    in_progress: "bg-blue-500",
    executing: "bg-blue-500",
    hypothesis: "bg-yellow-500",
    failed: "bg-red-500",
    killed: "bg-red-400",
  };

  return (
    <div className="space-y-2">
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        {counts.map((c) => (
          <div
            key={c.status}
            className={`${colors[c.status] ?? "bg-zinc-500"} transition-all`}
            style={{ width: `${(c.count / total) * 100}%` }}
            title={`${c.status}: ${c.count}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {counts.map((c) => (
          <span key={c.status} className="text-xs text-muted-foreground">
            <span className={`inline-block size-2 rounded-full mr-1 ${colors[c.status] ?? "bg-zinc-500"}`} />
            {c.status.replace(/_/g, " ")}: {c.count}
          </span>
        ))}
      </div>
    </div>
  );
}

interface SearchResult {
  id: string;
  name: string;
  short_id: string | null;
  template_id: string;
  status: string | null;
}

export function DashboardClient({
  initialData,
  templates,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  initialData: DashboardData;
  templates: EntityTemplate[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [isPending, startTransition] = useTransition();

  const templateMap = useMemo(() => {
    const map = new Map<string, EntityTemplate>();
    for (const t of templates) map.set(t.id, t);
    return map;
  }, [templates]);

  const processTemplateMap = useMemo(() => {
    const map = new Map<string, ProcessTemplate>();
    for (const t of data.processTemplates) map.set(t.id, t);
    return map;
  }, [data.processTemplates]);

  const refreshData = useCallback(() => {
    startTransition(async () => {
      try {
        const fresh = await fetchDashboardData();
        setData(fresh);
      } catch {
        // silently fail on refresh — stale data is better than no data
      }
    });
  }, []);

  // Real-time subscriptions for entity and process changes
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
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "processes",
          filter: `company_id=eq.${companyId}`,
        },
        () => refreshData()
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, refreshData]);

  // Search with debounce
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchEntities(searchQuery.trim());
        setSearchResults(results);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const taskTotal = data.taskStatusCounts.reduce((sum, c) => sum + c.count, 0);
  const experimentTotal = data.experimentStatusCounts.reduce((sum, c) => sum + c.count, 0);

  return (
    <div className="space-y-6">
      {/* Header + Search */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="mt-1 text-muted-foreground">
            Overview of entities, processes, and system health.
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search entities..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
          {searching && (
            <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}

          {/* Search results dropdown */}
          {searchQuery.trim() && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-80 overflow-y-auto rounded-md border bg-card shadow-lg">
              {searchResults.map((r) => {
                const template = templateMap.get(r.template_id);
                return (
                  <button
                    key={r.id}
                    onClick={() => {
                      router.push(`/entities/${r.id}`);
                      setSearchQuery("");
                    }}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted/50 transition-colors"
                  >
                    <span className="font-mono text-xs text-muted-foreground w-12 shrink-0">
                      {r.short_id ?? "—"}
                    </span>
                    <span className="truncate font-medium">{r.name}</span>
                    {template && (
                      <span
                        className="text-xs shrink-0"
                        style={template.color ? { color: template.color } : undefined}
                      >
                        {template.name}
                      </span>
                    )}
                    <span className="ml-auto shrink-0">
                      <StatusBadge status={r.status} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {searchQuery.trim() && !searching && searchResults.length === 0 && (
            <div className="absolute top-full left-0 right-0 z-50 mt-1 rounded-md border bg-card p-3 shadow-lg">
              <p className="text-sm text-muted-foreground">No results found.</p>
            </div>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          className="cursor-pointer hover:bg-muted/30 transition-colors"
          onClick={() => router.push("/entities")}
        >
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Box className="size-4" />
              Total Entities
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{data.totalEntities.toLocaleString()}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {data.entityCountsByTemplate.length} template {data.entityCountsByTemplate.length === 1 ? "type" : "types"} in use
            </p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer hover:bg-muted/30 transition-colors"
          onClick={() => router.push("/processes")}
        >
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Workflow className="size-4" />
              Active Processes
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{data.activeProcesses.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {data.processTemplates.length} workflow {data.processTemplates.length === 1 ? "template" : "templates"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <TrendingUp className="size-4" />
              Predictions
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {data.predictionStats.totalWithResult}
              <span className="text-base font-normal text-muted-foreground">
                {" "}/ {data.predictionStats.totalWithPrediction}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {data.predictionStats.totalWithPrediction > 0
                ? `${Math.round((data.predictionStats.totalWithResult / data.predictionStats.totalWithPrediction) * 100)}% resolved`
                : "No predictions yet"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <BarChart3 className="size-4" />
              Stocks Tracked
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {new Set(data.stocksOverview.map((s) => s.stock_name)).size}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {data.stocksOverview.length} observation{data.stocksOverview.length === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Entity type breakdown + status breakdowns */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Entity types card */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Box className="size-4" />
              Entities by Type
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.entityCountsByTemplate.length === 0 ? (
              <p className="text-sm text-muted-foreground">No entities yet.</p>
            ) : (
              <div className="space-y-3">
                {data.entityCountsByTemplate.map((item) => (
                  <button
                    key={item.templateId}
                    onClick={() => router.push(`/entities?template=${item.templateId}`)}
                    className="flex w-full items-center justify-between gap-2 text-left hover:bg-muted/30 -mx-2 px-2 py-1 rounded transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.templateColor ?? "#71717a" }}
                      />
                      <span className="text-sm truncate">{item.templateName}</span>
                    </div>
                    <span className="text-sm tabular-nums text-muted-foreground shrink-0">
                      {item.count}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Task status */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ListChecks className="size-4" />
              Tasks
            </CardTitle>
            <CardDescription>{taskTotal} total</CardDescription>
          </CardHeader>
          <CardContent>
            <StatusBar counts={data.taskStatusCounts} total={taskTotal} />
          </CardContent>
        </Card>

        {/* Experiment status */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FlaskConical className="size-4" />
              Experiments
            </CardTitle>
            <CardDescription>{experimentTotal} total</CardDescription>
          </CardHeader>
          <CardContent>
            <StatusBar counts={data.experimentStatusCounts} total={experimentTotal} />
          </CardContent>
        </Card>
      </div>

      {/* Active processes + Recent activity */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Active processes */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Workflow className="size-4" />
              Active Processes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.activeProcesses.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active processes.</p>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="w-[100px]">Status</TableHead>
                      <TableHead className="w-[80px] text-right">Progress</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.activeProcesses.map((proc) => {
                      const template = processTemplateMap.get(proc.template_id);
                      return (
                        <TableRow
                          key={proc.id}
                          className="cursor-pointer"
                          onClick={() => router.push(`/processes/${proc.id}`)}
                        >
                          <TableCell>
                            <div className="font-medium text-sm">{proc.name}</div>
                            {template && (
                              <div className="text-xs text-muted-foreground">{template.name}</div>
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={proc.status} />
                          </TableCell>
                          <TableCell className="text-right text-sm tabular-nums">
                            {proc.completion_pct != null ? `${Math.round(proc.completion_pct)}%` : "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="size-4" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentEntities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent activity.</p>
            ) : (
              <div className="space-y-1">
                {data.recentEntities.map((entity) => {
                  const template = templateMap.get(entity.template_id);
                  return (
                    <button
                      key={entity.id}
                      onClick={() => router.push(`/entities/${entity.id}`)}
                      className="flex w-full items-center gap-3 rounded px-2 py-1.5 text-left text-sm hover:bg-muted/50 transition-colors -mx-2"
                    >
                      <span
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: template?.color ?? "#71717a" }}
                      />
                      <span className="truncate font-medium flex-1">{entity.name}</span>
                      <StatusBadge status={entity.status} />
                      <span className="text-xs text-muted-foreground shrink-0 w-14 text-right">
                        {formatRelativeTime(entity.updated_at)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Stocks overview */}
      {data.stocksOverview.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="size-4" />
              Stocks Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Stock</TableHead>
                    <TableHead className="w-[120px] text-right">Level</TableHead>
                    <TableHead className="w-[80px]">Unit</TableHead>
                    <TableHead className="w-[140px]">Observed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.stocksOverview.map((stock) => (
                    <TableRow key={stock.id}>
                      <TableCell className="font-medium">{stock.stock_name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {stock.level != null ? stock.level.toLocaleString() : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{stock.unit ?? "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateTime(stock.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Loading indicator */}
      {isPending && (
        <div className="flex items-center justify-center py-2">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Refreshing...</span>
        </div>
      )}
    </div>
  );
}
