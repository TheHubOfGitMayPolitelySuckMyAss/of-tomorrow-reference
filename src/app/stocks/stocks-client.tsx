"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BarChart3,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Loader2,
  TrendingUp,
  Activity,
  StickyNote,
} from "lucide-react";
import type { StocksPageData, StockDetail, StockSummary } from "./actions";
import { fetchStocksPageData, fetchStockDetail, fetchStockNotes } from "./actions";

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDateShort(epochMs: number): string {
  return new Date(epochMs).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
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
  return new Date(epochMs).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/** SVG sparkline component */
function Sparkline({
  data,
  normalRange,
  width = 120,
  height = 32,
}: {
  data: number[];
  normalRange?: { min: number; max: number } | null;
  width?: number;
  height?: number;
}) {
  if (data.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-xs text-muted-foreground"
        style={{ width, height }}
      >
        {data.length === 1 ? data[0].toLocaleString() : "—"}
      </div>
    );
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const padding = 2;
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;

  const points = data.map((val, i) => {
    const x = padding + (i / (data.length - 1)) * innerWidth;
    const y = padding + innerHeight - ((val - min) / range) * innerHeight;
    return `${x},${y}`;
  });

  // Normal range band
  let rangeBand = null;
  if (normalRange) {
    const rangeMinY =
      padding + innerHeight - ((normalRange.min - min) / range) * innerHeight;
    const rangeMaxY =
      padding + innerHeight - ((normalRange.max - min) / range) * innerHeight;
    const clampedMinY = Math.min(Math.max(rangeMaxY, padding), height - padding);
    const clampedMaxY = Math.min(Math.max(rangeMinY, padding), height - padding);
    rangeBand = (
      <rect
        x={padding}
        y={clampedMinY}
        width={innerWidth}
        height={Math.max(0, clampedMaxY - clampedMinY)}
        fill="currentColor"
        className="text-green-500/15"
      />
    );
  }

  return (
    <svg width={width} height={height} className="shrink-0">
      {rangeBand}
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-blue-400"
      />
      {/* Latest point dot */}
      {data.length > 0 && (
        <circle
          cx={padding + ((data.length - 1) / (data.length - 1)) * innerWidth}
          cy={
            padding +
            innerHeight -
            ((data[data.length - 1] - min) / range) * innerHeight
          }
          r="2"
          fill="currentColor"
          className="text-blue-400"
        />
      )}
    </svg>
  );
}

/** Flow item from JSONB */
interface FlowItem {
  name?: string;
  type?: "inflow" | "outflow";
  amount?: number;
  unit?: string;
  source?: string;
}

function FlowBadge({ flow }: { flow: FlowItem }) {
  const isInflow = flow.type === "inflow";
  return (
    <div className="flex items-center gap-1.5 text-sm">
      {isInflow ? (
        <ArrowUpRight className="size-3.5 text-green-400" />
      ) : (
        <ArrowDownRight className="size-3.5 text-red-400" />
      )}
      <span className={isInflow ? "text-green-400" : "text-red-400"}>
        {flow.amount != null ? flow.amount.toLocaleString() : "—"}
      </span>
      {flow.unit && (
        <span className="text-muted-foreground text-xs">{flow.unit}</span>
      )}
      <span className="text-muted-foreground">
        {flow.name ?? (isInflow ? "Inflow" : "Outflow")}
      </span>
      {flow.source && (
        <span className="text-xs text-muted-foreground">({flow.source})</span>
      )}
    </div>
  );
}

function LevelChangeIndicator({
  data,
}: {
  data: number[];
}) {
  if (data.length < 2) return <Minus className="size-4 text-muted-foreground" />;

  const prev = data[data.length - 2];
  const curr = data[data.length - 1];
  const diff = curr - prev;
  const pct = prev !== 0 ? (diff / prev) * 100 : 0;

  if (Math.abs(diff) < 0.001) {
    return <Minus className="size-4 text-muted-foreground" />;
  }

  return (
    <span className={`flex items-center gap-0.5 text-xs ${diff > 0 ? "text-green-400" : "text-red-400"}`}>
      {diff > 0 ? (
        <ArrowUpRight className="size-3.5" />
      ) : (
        <ArrowDownRight className="size-3.5" />
      )}
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

/** Stock detail drill-down view */
function StockDetailView({
  detail,
  notes,
  onBack,
}: {
  detail: StockDetail;
  notes: Array<{ id: string; name: string; content: string; created_at: number }>;
  onBack: () => void;
}) {
  const router = useRouter();
  const chronologicalObs = useMemo(
    () => [...detail.observations].reverse(),
    [detail.observations]
  );

  const chartData = chronologicalObs
    .map((o) => o.level)
    .filter((l): l is number => l != null);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="size-4 mr-1" />
          Back
        </Button>
        <div>
          <h2 className="text-xl font-bold">{detail.stockName}</h2>
          <p className="text-sm text-muted-foreground">
            <button
              className="hover:underline"
              onClick={() => router.push(`/entities/${detail.entityId}`)}
            >
              {detail.entityName}
            </button>
            {detail.unit && ` — ${detail.unit}`}
          </p>
        </div>
        {detail.normalRange && (
          <Badge variant="outline" className="ml-auto">
            Normal: {detail.normalRange.min}–{detail.normalRange.max}
            {detail.unit ? ` ${detail.unit}` : ""}
          </Badge>
        )}
      </div>

      {/* Time-series chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="size-4" />
            Time Series
          </CardTitle>
          <CardDescription>
            {detail.observations.length} observation
            {detail.observations.length === 1 ? "" : "s"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {chartData.length < 2 ? (
            <p className="text-sm text-muted-foreground">
              Not enough data for time series visualization.
            </p>
          ) : (
            <TimeSeriesChart
              data={chartData}
              labels={chronologicalObs.map((o) => formatDateShort(o.created_at))}
              normalRange={detail.normalRange}
              unit={detail.unit}
            />
          )}
        </CardContent>
      </Card>

      {/* Observations table with flows */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="size-4" />
            Observations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[140px]">Date</TableHead>
                  <TableHead className="w-[100px] text-right">Level</TableHead>
                  <TableHead className="w-[80px]">Unit</TableHead>
                  <TableHead>Flows</TableHead>
                  <TableHead className="w-[120px]">Period</TableHead>
                  <TableHead className="w-[100px]">Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detail.observations.map((obs) => {
                  const flows = (obs.flows as FlowItem[] | null) ?? [];
                  const isOutOfRange =
                    detail.normalRange != null &&
                    obs.level != null &&
                    (obs.level < detail.normalRange.min ||
                      obs.level > detail.normalRange.max);

                  return (
                    <TableRow key={obs.id}>
                      <TableCell className="text-sm">
                        {formatDateTime(obs.created_at)}
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums font-medium ${
                          isOutOfRange
                            ? "text-amber-400"
                            : ""
                        }`}
                      >
                        {obs.level != null ? obs.level.toLocaleString() : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {obs.unit ?? "—"}
                      </TableCell>
                      <TableCell>
                        {flows.length > 0 ? (
                          <div className="space-y-1">
                            {flows.map((flow, i) => (
                              <FlowBadge key={i} flow={flow} />
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {obs.period_start && obs.period_end
                          ? `${new Date(obs.period_start).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${new Date(obs.period_end).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                          : "—"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {obs.source_type ?? "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Notes */}
      {notes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <StickyNote className="size-4" />
              Notes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-md border p-3 hover:bg-muted/30 cursor-pointer transition-colors"
                  onClick={() => router.push(`/entities/${note.id}`)}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-medium">{note.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatRelativeTime(note.created_at)}
                    </span>
                  </div>
                  {note.content && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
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

/** Larger time-series chart for drill-down */
function TimeSeriesChart({
  data,
  labels,
  normalRange,
  unit,
}: {
  data: number[];
  labels: string[];
  normalRange: { min: number; max: number } | null;
  unit: string | null;
}) {
  const width = 700;
  const height = 200;
  const padding = { top: 16, right: 16, bottom: 28, left: 56 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const allValues = [...data];
  if (normalRange) {
    allValues.push(normalRange.min, normalRange.max);
  }
  const min = Math.min(...allValues);
  const max = Math.max(...allValues);
  const range = max - min || 1;

  const toX = (i: number) =>
    padding.left + (i / (data.length - 1)) * innerWidth;
  const toY = (val: number) =>
    padding.top + innerHeight - ((val - min) / range) * innerHeight;

  const points = data.map((val, i) => `${toX(i)},${toY(val)}`);

  // Y-axis ticks (5 ticks)
  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const val = min + (range * i) / 4;
    return { val, y: toY(val) };
  });

  // X-axis labels (show at most 8)
  const step = Math.max(1, Math.floor(labels.length / 8));
  const xLabels = labels.filter((_, i) => i % step === 0 || i === labels.length - 1);
  const xLabelIndices = labels
    .map((_, i) => i)
    .filter((i) => i % step === 0 || i === labels.length - 1);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[700px]">
      {/* Grid lines */}
      {yTicks.map((tick, i) => (
        <line
          key={i}
          x1={padding.left}
          x2={width - padding.right}
          y1={tick.y}
          y2={tick.y}
          stroke="currentColor"
          strokeOpacity="0.1"
          strokeWidth="1"
        />
      ))}

      {/* Normal range band */}
      {normalRange && (
        <rect
          x={padding.left}
          y={toY(normalRange.max)}
          width={innerWidth}
          height={Math.max(0, toY(normalRange.min) - toY(normalRange.max))}
          fill="currentColor"
          className="text-green-500/10"
        />
      )}

      {/* Normal range boundary lines */}
      {normalRange && (
        <>
          <line
            x1={padding.left}
            x2={width - padding.right}
            y1={toY(normalRange.min)}
            y2={toY(normalRange.min)}
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 4"
            className="text-green-500/40"
          />
          <line
            x1={padding.left}
            x2={width - padding.right}
            y1={toY(normalRange.max)}
            y2={toY(normalRange.max)}
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 4"
            className="text-green-500/40"
          />
        </>
      )}

      {/* Data line */}
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="text-blue-400"
      />

      {/* Data points */}
      {data.map((val, i) => {
        const isOutOfRange =
          normalRange != null &&
          (val < normalRange.min || val > normalRange.max);
        return (
          <circle
            key={i}
            cx={toX(i)}
            cy={toY(val)}
            r="3"
            fill="currentColor"
            className={isOutOfRange ? "text-amber-400" : "text-blue-400"}
          />
        );
      })}

      {/* Y-axis labels */}
      {yTicks.map((tick, i) => (
        <text
          key={i}
          x={padding.left - 8}
          y={tick.y + 4}
          textAnchor="end"
          className="fill-muted-foreground text-[10px]"
        >
          {tick.val.toLocaleString(undefined, { maximumFractionDigits: 1 })}
        </text>
      ))}

      {/* X-axis labels */}
      {xLabelIndices.map((idx, i) => (
        <text
          key={i}
          x={toX(idx)}
          y={height - 4}
          textAnchor="middle"
          className="fill-muted-foreground text-[10px]"
        >
          {xLabels[i]}
        </text>
      ))}

      {/* Unit label */}
      {unit && (
        <text
          x={padding.left - 8}
          y={padding.top - 4}
          textAnchor="end"
          className="fill-muted-foreground text-[9px]"
        >
          {unit}
        </text>
      )}
    </svg>
  );
}

export function StocksClient({
  initialData,
}: {
  initialData: StocksPageData;
}) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [selectedStock, setSelectedStock] = useState<{
    entityId: string;
    stockName: string;
  } | null>(null);
  const [detail, setDetail] = useState<StockDetail | null>(null);
  const [notes, setNotes] = useState<
    Array<{ id: string; name: string; content: string; created_at: number }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const refreshData = useCallback(() => {
    startTransition(async () => {
      try {
        const fresh = await fetchStocksPageData();
        setData(fresh);
      } catch {
        // silently fail — stale data is better than no data
      }
    });
  }, []);

  // Real-time subscription
  useEffect(() => {
    const client = createClient(data.supabaseUrl, data.supabaseKey);
    const channel = client
      .channel("stocks-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "stocks_and_flows",
          filter: `company_id=eq.${data.companyId}`,
        },
        () => refreshData()
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [data.supabaseUrl, data.supabaseKey, data.companyId, refreshData]);

  // Load detail when stock is selected
  const handleSelectStock = useCallback(
    async (entityId: string, stockName: string) => {
      setSelectedStock({ entityId, stockName });
      setLoading(true);
      try {
        const [detailData, notesData] = await Promise.all([
          fetchStockDetail(entityId, stockName),
          fetchStockNotes(entityId),
        ]);
        setDetail(detailData);
        setNotes(notesData);
      } catch {
        setDetail(null);
        setNotes([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Detail view
  if (selectedStock && detail && !loading) {
    return (
      <StockDetailView
        detail={detail}
        notes={notes}
        onBack={() => {
          setSelectedStock(null);
          setDetail(null);
          setNotes([]);
        }}
      />
    );
  }

  // Loading detail
  if (selectedStock && loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-muted-foreground">Loading stock details...</span>
      </div>
    );
  }

  // Overview
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Stocks & Flows</h1>
        <p className="mt-1 text-muted-foreground">
          Monitor stock levels, flow breakdowns, and trends across entities.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <BarChart3 className="size-4" />
              Tracked Stocks
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {data.stocks.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {new Set(data.stocks.map((s) => s.entityId)).size} entit
              {new Set(data.stocks.map((s) => s.entityId)).size === 1
                ? "y"
                : "ies"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Activity className="size-4" />
              Total Observations
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {data.stocks.reduce((sum, s) => sum + s.observationCount, 0)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Across all stock types
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <TrendingUp className="size-4" />
              Out of Range
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {data.stocks.filter((s) => s.isOutOfRange).length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {data.stocks.filter((s) => s.normalRange != null).length} with
              configured ranges
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Stock cards grid */}
      {data.stocks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BarChart3 className="size-8 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">
              No stock observations recorded yet.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Stock observations will appear here when entities with
              stock_observations config produce data.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.stocks.map((stock) => (
            <Card
              key={`${stock.entityId}::${stock.stockName}`}
              className="cursor-pointer hover:bg-muted/30 transition-colors"
              onClick={() =>
                handleSelectStock(stock.entityId, stock.stockName)
              }
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{stock.stockName}</CardTitle>
                  {stock.isOutOfRange && (
                    <Badge variant="destructive" className="text-xs">
                      Out of range
                    </Badge>
                  )}
                </div>
                <CardDescription className="truncate">
                  {stock.entityName}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold tabular-nums">
                        {stock.latestLevel != null
                          ? stock.latestLevel.toLocaleString()
                          : "—"}
                      </span>
                      {stock.unit && (
                        <span className="text-sm text-muted-foreground">
                          {stock.unit}
                        </span>
                      )}
                      <LevelChangeIndicator data={stock.sparklineData} />
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{stock.observationCount} obs</span>
                      <span>·</span>
                      <span>{formatRelativeTime(stock.latestCreatedAt)}</span>
                    </div>
                    {stock.normalRange && (
                      <div className="mt-1 text-xs text-muted-foreground">
                        Range: {stock.normalRange.min}–{stock.normalRange.max}
                      </div>
                    )}
                  </div>
                  <Sparkline
                    data={stock.sparklineData}
                    normalRange={stock.normalRange}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Refreshing indicator */}
      {isPending && (
        <div className="flex items-center justify-center py-2">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">
            Refreshing...
          </span>
        </div>
      )}
    </div>
  );
}
