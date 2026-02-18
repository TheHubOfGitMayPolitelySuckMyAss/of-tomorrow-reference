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
  RefreshCw,
  ArrowLeft,
  AlertTriangle,
  Activity,
  Brain,
  TrendingDown,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import type { FeedbackLoopsPageData, LoopSummary } from "./actions";
import { fetchFeedbackLoopsPageData, fetchLoopDetail } from "./actions";

// ── Formatting helpers ──────────────────────────────────────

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

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ── Action color helpers ────────────────────────────────────

const ACTION_COLORS = [
  "bg-blue-500",
  "bg-green-500",
  "bg-amber-500",
  "bg-purple-500",
  "bg-red-500",
  "bg-cyan-500",
  "bg-pink-500",
  "bg-orange-500",
];

function getActionColor(index: number): string {
  return ACTION_COLORS[index % ACTION_COLORS.length];
}

// ── SVG Sparkline ───────────────────────────────────────────

function ConfidenceSparkline({
  data,
  minConfidence,
  width = 120,
  height = 32,
}: {
  data: number[];
  minConfidence?: number | null;
  width?: number;
  height?: number;
}) {
  if (data.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-xs text-muted-foreground"
        style={{ width, height }}
      >
        {data.length === 1 ? `${(data[0] * 100).toFixed(0)}%` : "—"}
      </div>
    );
  }

  const min = Math.min(...data, minConfidence ?? 1);
  const max = Math.max(...data, 1);
  const range = max - min || 1;
  const padding = 2;
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;

  const points = data.map((val, i) => {
    const x = padding + (i / (data.length - 1)) * innerWidth;
    const y = padding + innerHeight - ((val - min) / range) * innerHeight;
    return `${x},${y}`;
  });

  // Min confidence threshold line
  let thresholdLine = null;
  if (minConfidence != null) {
    const y =
      padding + innerHeight - ((minConfidence - min) / range) * innerHeight;
    const clampedY = Math.min(Math.max(y, padding), height - padding);
    thresholdLine = (
      <line
        x1={padding}
        x2={width - padding}
        y1={clampedY}
        y2={clampedY}
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="3 3"
        className="text-amber-500/50"
      />
    );
  }

  return (
    <svg width={width} height={height} className="shrink-0">
      {thresholdLine}
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-blue-400"
      />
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
    </svg>
  );
}

// ── Confidence Time Series Chart ────────────────────────────

function ConfidenceChart({
  data,
  labels,
  minConfidence,
}: {
  data: number[];
  labels: string[];
  minConfidence: number | null;
}) {
  const width = 700;
  const height = 200;
  const pad = { top: 16, right: 16, bottom: 28, left: 56 };
  const innerWidth = width - pad.left - pad.right;
  const innerHeight = height - pad.top - pad.bottom;

  const allValues = [...data];
  if (minConfidence != null) allValues.push(minConfidence);
  allValues.push(0, 1); // confidence is 0-1

  const min = Math.min(...allValues);
  const max = Math.max(...allValues);
  const range = max - min || 1;

  const toX = (i: number) =>
    pad.left + (i / Math.max(data.length - 1, 1)) * innerWidth;
  const toY = (val: number) =>
    pad.top + innerHeight - ((val - min) / range) * innerHeight;

  const points = data.map((val, i) => `${toX(i)},${toY(val)}`);

  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const val = min + (range * i) / 4;
    return { val, y: toY(val) };
  });

  const step = Math.max(1, Math.floor(labels.length / 8));
  const xLabelIndices = labels
    .map((_, i) => i)
    .filter((i) => i % step === 0 || i === labels.length - 1);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[700px]">
      {/* Grid lines */}
      {yTicks.map((tick, i) => (
        <line
          key={i}
          x1={pad.left}
          x2={width - pad.right}
          y1={tick.y}
          y2={tick.y}
          stroke="currentColor"
          strokeOpacity="0.1"
          strokeWidth="1"
        />
      ))}

      {/* Min confidence threshold */}
      {minConfidence != null && (
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={toY(minConfidence)}
          y2={toY(minConfidence)}
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 4"
          className="text-amber-500/40"
        />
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
        const belowThreshold =
          minConfidence != null && val < minConfidence;
        return (
          <circle
            key={i}
            cx={toX(i)}
            cy={toY(val)}
            r="3"
            fill="currentColor"
            className={belowThreshold ? "text-amber-400" : "text-blue-400"}
          />
        );
      })}

      {/* Y-axis labels */}
      {yTicks.map((tick, i) => (
        <text
          key={i}
          x={pad.left - 8}
          y={tick.y + 4}
          textAnchor="end"
          className="fill-muted-foreground text-[10px]"
        >
          {(tick.val * 100).toFixed(0)}%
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
          {labels[idx]}
        </text>
      ))}

      {/* Label */}
      <text
        x={pad.left - 8}
        y={pad.top - 4}
        textAnchor="end"
        className="fill-muted-foreground text-[9px]"
      >
        confidence
      </text>
    </svg>
  );
}

// ── Action Distribution Bar ─────────────────────────────────

function ActionDistributionBar({
  distribution,
}: {
  distribution: Record<string, number>;
}) {
  const entries = Object.entries(distribution).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, count]) => sum + count, 0);

  if (total === 0) {
    return (
      <span className="text-xs text-muted-foreground">No actions yet</span>
    );
  }

  return (
    <div className="space-y-1.5">
      {/* Stacked bar */}
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
        {entries.map(([action, count], i) => (
          <div
            key={action}
            className={`${getActionColor(i)} transition-all`}
            style={{ width: `${(count / total) * 100}%` }}
            title={`${action}: ${count}`}
          />
        ))}
      </div>
      {/* Legend */}
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {entries.map(([action, count], i) => (
          <div key={action} className="flex items-center gap-1 text-xs">
            <div
              className={`size-2 rounded-full ${getActionColor(i)}`}
            />
            <span className="text-muted-foreground">
              {action.replace(/_/g, " ")}
            </span>
            <span className="tabular-nums font-medium">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Loop Detail View ────────────────────────────────────────

function LoopDetailView({
  loop,
  onBack,
}: {
  loop: LoopSummary;
  onBack: () => void;
}) {
  const router = useRouter();
  const t = loop.template;

  const availableActions = useMemo(() => {
    const raw = t.available_actions;
    if (Array.isArray(raw)) return raw as Array<{ name?: string; description?: string }>;
    return [];
  }, [t.available_actions]);

  const dataToInclude = useMemo(() => {
    const raw = t.data_to_include;
    if (Array.isArray(raw)) return raw as Array<{ source?: string; field?: string; description?: string }>;
    return [];
  }, [t.data_to_include]);

  const observation = useMemo(() => {
    return (t.observation ?? {}) as Record<string, unknown>;
  }, [t.observation]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="size-4 mr-1" />
          Back
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold">{t.name}</h2>
            <Badge
              variant={t.is_active !== false ? "default" : "secondary"}
            >
              {t.is_active !== false ? "Active" : "Inactive"}
            </Badge>
            {t.loop_type && (
              <Badge variant="outline">{t.loop_type}</Badge>
            )}
            {loop.isConfidenceDeclining && (
              <Badge variant="destructive" className="flex items-center gap-1">
                <TrendingDown className="size-3" />
                Declining
              </Badge>
            )}
          </div>
          {t.description && (
            <p className="mt-1 text-sm text-muted-foreground">
              {t.description}
            </p>
          )}
        </div>
      </div>

      {/* Summary row */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Evaluations</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {loop.evaluationCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Confidence</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {loop.averageConfidence != null
                ? `${(loop.averageConfidence * 100).toFixed(0)}%`
                : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Min Confidence</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {t.min_confidence != null
                ? `${(t.min_confidence * 100).toFixed(0)}%`
                : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Escalation threshold
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Version</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {t.version ?? 1}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Confidence trend chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="size-4" />
            Confidence Trend
          </CardTitle>
          <CardDescription>
            {loop.confidenceTrend.length} data point
            {loop.confidenceTrend.length === 1 ? "" : "s"}
            {t.min_confidence != null && (
              <> — dashed line at {(t.min_confidence * 100).toFixed(0)}%
                escalation threshold</>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loop.confidenceTrend.length < 2 ? (
            <p className="text-sm text-muted-foreground">
              Not enough evaluations for trend visualization.
            </p>
          ) : (
            <ConfidenceChart
              data={loop.confidenceTrend}
              labels={loop.confidenceTrendLabels}
              minConfidence={t.min_confidence}
            />
          )}
        </CardContent>
      </Card>

      {/* Action distribution + template config */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Action distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Action Distribution</CardTitle>
            <CardDescription>
              How actions have been distributed across evaluations
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ActionDistributionBar distribution={loop.actionDistribution} />
          </CardContent>
        </Card>

        {/* Template configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Loop Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {t.evaluation_criteria && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">
                  Evaluation Criteria
                </p>
                <p className="text-sm">{t.evaluation_criteria}</p>
              </div>
            )}
            {Object.keys(observation).length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">
                  Observation Trigger
                </p>
                <pre className="text-xs bg-muted/30 rounded-md p-2 overflow-x-auto">
                  {JSON.stringify(observation, null, 2)}
                </pre>
              </div>
            )}
            {availableActions.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">
                  Available Actions ({availableActions.length})
                </p>
                <div className="space-y-1">
                  {availableActions.map((a, i) => (
                    <div key={i} className="text-sm">
                      <span className="font-medium">
                        {(a.name ?? `Action ${i + 1}`).replace(/_/g, " ")}
                      </span>
                      {a.description && (
                        <span className="text-muted-foreground">
                          {" "}— {a.description}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {dataToInclude.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">
                  Data Included ({dataToInclude.length})
                </p>
                <div className="space-y-1">
                  {dataToInclude.map((d, i) => (
                    <div key={i} className="text-sm text-muted-foreground">
                      {d.source ?? "source"}.{d.field ?? "field"}
                      {d.description && ` — ${d.description}`}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent evaluations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Brain className="size-4" />
            Recent Evaluations
          </CardTitle>
          <CardDescription>
            LLM reasoning and actions taken
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loop.recentEvaluations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No evaluations recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {loop.recentEvaluations.map((evaluation) => (
                <div
                  key={evaluation.id}
                  className="rounded-md border p-3 hover:bg-muted/30 cursor-pointer transition-colors"
                  onClick={() => router.push(`/entities/${evaluation.id}`)}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {evaluation.name}
                      </span>
                      {evaluation.attributes.action_taken && (
                        <Badge variant="outline" className="text-xs">
                          {evaluation.attributes.action_taken.replace(/_/g, " ")}
                        </Badge>
                      )}
                      {evaluation.attributes.escalated && (
                        <Badge variant="destructive" className="text-xs">
                          Escalated
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {evaluation.attributes.confidence != null && (
                        <Badge
                          variant={
                            evaluation.attributes.confidence >=
                            (loop.template.min_confidence ?? 0.5)
                              ? "default"
                              : "destructive"
                          }
                          className="tabular-nums"
                        >
                          {(evaluation.attributes.confidence * 100).toFixed(0)}%
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {formatRelativeTime(evaluation.created_at)}
                      </span>
                    </div>
                  </div>

                  {/* LLM Reasoning */}
                  {evaluation.attributes.reasoning && (
                    <div className="mt-2 rounded bg-muted/20 p-2">
                      <p className="text-xs font-medium text-muted-foreground mb-1">
                        LLM Reasoning
                      </p>
                      <p className="text-sm whitespace-pre-wrap">
                        {evaluation.attributes.reasoning}
                      </p>
                    </div>
                  )}

                  {/* Observation summary */}
                  {evaluation.attributes.observation_summary && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {evaluation.attributes.observation_summary}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Main Client Component ───────────────────────────────────

export function FeedbackLoopsClient({
  initialData,
}: {
  initialData: FeedbackLoopsPageData;
}) {
  const [data, setData] = useState(initialData);
  const [selectedLoop, setSelectedLoop] = useState<string | null>(null);
  const [detail, setDetail] = useState<LoopSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const refreshData = useCallback(() => {
    startTransition(async () => {
      try {
        const fresh = await fetchFeedbackLoopsPageData();
        setData(fresh);
      } catch {
        // stale data is better than no data
      }
    });
  }, []);

  // Real-time subscription for entity changes (loop_evaluation entities)
  useEffect(() => {
    const client = createClient(data.supabaseUrl, data.supabaseKey);
    const channel = client
      .channel("feedback-loops-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entities",
          filter: `company_id=eq.${data.companyId}`,
        },
        () => refreshData()
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [data.supabaseUrl, data.supabaseKey, data.companyId, refreshData]);

  // Load detail when loop is selected
  const handleSelectLoop = useCallback(async (templateId: string) => {
    setSelectedLoop(templateId);
    setLoading(true);
    try {
      const detailData = await fetchLoopDetail(templateId);
      setDetail(detailData);
    } catch {
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Detail view
  if (selectedLoop && detail && !loading) {
    return (
      <LoopDetailView
        loop={detail}
        onBack={() => {
          setSelectedLoop(null);
          setDetail(null);
        }}
      />
    );
  }

  // Loading detail
  if (selectedLoop && loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-muted-foreground">
          Loading loop details...
        </span>
      </div>
    );
  }

  // Computed stats
  const activeLoops = data.loops.filter(
    (l) => l.template.is_active !== false
  );
  const totalEvaluations = data.loops.reduce(
    (sum, l) => sum + l.evaluationCount,
    0
  );
  const decliningCount = data.loops.filter(
    (l) => l.isConfidenceDeclining
  ).length;

  // Overview
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Feedback Loops</h1>
        <p className="mt-1 text-muted-foreground">
          Monitor active feedback loops, evaluations, and confidence trends.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <RefreshCw className="size-4" />
              Active Loops
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {activeLoops.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {data.loops.length} total template
              {data.loops.length === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Brain className="size-4" />
              Total Evaluations
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {totalEvaluations}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Across all loops
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <CheckCircle2 className="size-4" />
              Avg Confidence
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {(() => {
                const allConf = data.loops
                  .map((l) => l.averageConfidence)
                  .filter((c): c is number => c != null);
                if (allConf.length === 0) return "—";
                const avg =
                  allConf.reduce((a, b) => a + b, 0) / allConf.length;
                return `${(avg * 100).toFixed(0)}%`;
              })()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Across active loops
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <AlertTriangle className="size-4" />
              Declining
            </CardDescription>
            <CardTitle
              className={`text-3xl tabular-nums ${decliningCount > 0 ? "text-amber-400" : ""}`}
            >
              {decliningCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Loops with declining confidence
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Declining confidence warnings */}
      {decliningCount > 0 && (
        <Card className="border-amber-500/30">
          <CardContent className="py-3">
            <div className="flex items-start gap-3">
              <TrendingDown className="size-5 text-amber-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-amber-400">
                  Declining Confidence Detected
                </p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {data.loops
                    .filter((l) => l.isConfidenceDeclining)
                    .map((l) => l.template.name)
                    .join(", ")}{" "}
                  — recent evaluations show lower confidence than previous
                  evaluations. Review the evaluation reasoning and consider
                  adjusting loop parameters.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Loop cards */}
      {data.loops.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <RefreshCw className="size-8 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">
              No feedback loop templates found.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Feedback loop templates will appear here when created.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.loops.map((loop) => (
            <Card
              key={loop.template.id}
              className="cursor-pointer hover:bg-muted/30 transition-colors"
              onClick={() => handleSelectLoop(loop.template.id)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    {loop.template.name}
                  </CardTitle>
                  <div className="flex items-center gap-1.5">
                    {loop.isConfidenceDeclining && (
                      <TrendingDown className="size-4 text-amber-400" />
                    )}
                    <Badge
                      variant={
                        loop.template.is_active !== false
                          ? "default"
                          : "secondary"
                      }
                      className="text-xs"
                    >
                      {loop.template.is_active !== false
                        ? "Active"
                        : "Inactive"}
                    </Badge>
                  </div>
                </div>
                <CardDescription className="line-clamp-2">
                  {loop.template.description ?? loop.template.slug}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {/* Stats row */}
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-bold tabular-nums">
                          {loop.evaluationCount}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          evaluation{loop.evaluationCount === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        {loop.averageConfidence != null && (
                          <span>
                            Avg:{" "}
                            {(loop.averageConfidence * 100).toFixed(0)}%
                          </span>
                        )}
                        {loop.template.loop_type && (
                          <>
                            <span>·</span>
                            <span>{loop.template.loop_type}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <ConfidenceSparkline
                      data={loop.confidenceTrend}
                      minConfidence={loop.template.min_confidence}
                    />
                  </div>

                  {/* Action distribution mini */}
                  {Object.keys(loop.actionDistribution).length > 0 && (
                    <ActionDistributionBar
                      distribution={loop.actionDistribution}
                    />
                  )}

                  {/* Latest evaluation */}
                  {loop.latestEvaluation && (
                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t">
                      <span className="truncate mr-2">
                        Last:{" "}
                        {loop.latestEvaluation.attributes.action_taken?.replace(
                          /_/g,
                          " "
                        ) ?? "—"}
                      </span>
                      <span className="shrink-0">
                        {formatRelativeTime(
                          loop.latestEvaluation.created_at
                        )}
                      </span>
                    </div>
                  )}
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
