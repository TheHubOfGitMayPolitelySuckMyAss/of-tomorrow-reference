"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Clock,
  Download,
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  Send,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { Entity, EntityTemplate, Edge, EdgeTemplate } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";
import type { Json } from "@/lib/database.types";
import { updateEntityStatus, createNote, fetchEntityDetail } from "./actions";

type EntityHistory = Tables<"entity_history">;

interface LifecycleState {
  name: string;
  is_executing: boolean;
  is_terminal?: boolean;
}

// ── Helpers ──────────────────────────────────────────────────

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

function formatTimestamp(ts: string | null): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const statusVariants: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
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

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <Badge variant="outline">—</Badge>;
  return (
    <Badge variant={statusVariants[status] ?? "outline"}>
      {status.replace(/_/g, " ")}
    </Badge>
  );
}

function isFileReference(
  data: unknown
): data is { type: "file"; url: string; mime_type?: string } {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as Record<string, unknown>).type === "file" &&
    typeof (data as Record<string, unknown>).url === "string"
  );
}

// ── Attribute Renderer ───────────────────────────────────────

function renderAttributeValue(value: Json, type?: string): React.ReactNode {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground">—</span>;
  }

  if (type === "url" || (typeof value === "string" && value.startsWith("http"))) {
    return (
      <a
        href={String(value)}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary hover:underline inline-flex items-center gap-1"
      >
        {String(value).length > 60
          ? String(value).slice(0, 57) + "..."
          : String(value)}
        <ExternalLink className="size-3" />
      </a>
    );
  }

  if (type === "boolean" || typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (type === "date" && typeof value === "string") {
    return formatDate(new Date(value).getTime());
  }

  if (typeof value === "object" && Array.isArray(value)) {
    if (value.length === 0)
      return <span className="text-muted-foreground">[]</span>;
    return (
      <div className="space-y-1">
        {value.map((item, i) => (
          <div key={i} className="text-sm">
            {typeof item === "object" ? (
              <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(item, null, 2)}
              </pre>
            ) : (
              String(item)
            )}
          </div>
        ))}
      </div>
    );
  }

  if (typeof value === "object") {
    return (
      <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }

  return String(value);
}

function AttributeSection({
  schema,
  data,
}: {
  schema: Json | null;
  data: Json | null;
}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;

  const schemaObj =
    schema && typeof schema === "object" && !Array.isArray(schema)
      ? schema
      : null;
  const properties =
    schemaObj?.properties &&
    typeof schemaObj.properties === "object" &&
    !Array.isArray(schemaObj.properties)
      ? (schemaObj.properties as Record<string, Record<string, Json>>)
      : null;

  const entries = Object.entries(data as Record<string, Json>);
  if (entries.length === 0) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {entries.map(([key, value]) => {
        const propSchema = properties?.[key];
        const type = propSchema?.type as string | undefined;
        const label = key
          .replace(/_/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

        return (
          <div key={key} className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <div className="text-sm">{renderAttributeValue(value, type)}</div>
          </div>
        );
      })}
    </div>
  );
}

// ── Data Section (input/output with file download) ───────────

function DataSection({
  label,
  data,
  schema,
}: {
  label: string;
  data: Json | null;
  schema: Json | null;
}) {
  if (!data) return null;

  if (isFileReference(data)) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">{label}</CardTitle>
          <CardDescription>Stored as file (large payload)</CardDescription>
        </CardHeader>
        <CardContent>
          <a
            href={data.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2"
          >
            <Button variant="outline" size="sm">
              <Download className="size-4 mr-1" />
              Download {data.mime_type ?? "file"}
            </Button>
          </a>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <AttributeSection schema={schema} data={data} />
      </CardContent>
    </Card>
  );
}

// ── Learning Loop Section ────────────────────────────────────

function LearningLoopSection({ entity }: { entity: Entity }) {
  const hasAny =
    entity.hypothesis ||
    entity.prediction ||
    entity.result ||
    entity.delta ||
    entity.decision ||
    entity.adjusted_variable;

  if (!hasAny) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Learning Loop</CardTitle>
        <CardDescription>
          Hypothesis, prediction, result, and decision cycle
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2">
          {entity.hypothesis && (
            <div className="space-y-1 sm:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">
                Hypothesis
              </p>
              <p className="text-sm">{entity.hypothesis}</p>
            </div>
          )}
          {entity.prediction && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Prediction (immutable)
              </p>
              <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {typeof entity.prediction === "object"
                  ? JSON.stringify(entity.prediction, null, 2)
                  : String(entity.prediction)}
              </pre>
            </div>
          )}
          {entity.result && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Result
              </p>
              <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {typeof entity.result === "object"
                  ? JSON.stringify(entity.result, null, 2)
                  : String(entity.result)}
              </pre>
            </div>
          )}
          {entity.delta && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Delta</p>
              <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {typeof entity.delta === "object"
                  ? JSON.stringify(entity.delta, null, 2)
                  : String(entity.delta)}
              </pre>
            </div>
          )}
          {entity.decision && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Decision
              </p>
              <Badge
                variant={
                  entity.decision === "kill"
                    ? "destructive"
                    : entity.decision === "scale"
                      ? "default"
                      : "secondary"
                }
              >
                {entity.decision}
              </Badge>
            </div>
          )}
          {entity.adjusted_variable && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Adjusted Variable
              </p>
              <p className="text-sm font-mono">{entity.adjusted_variable}</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ── History Timeline ─────────────────────────────────────────

function HistoryTimeline({ history }: { history: EntityHistory[] }) {
  if (history.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">History</CardTitle>
        <CardDescription>Status changes and attribute updates</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {history.map((h) => (
            <div key={h.id} className="flex items-start gap-3 text-sm">
              <Clock className="size-4 mt-0.5 text-muted-foreground shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {h.old_status && h.new_status ? (
                    <>
                      <StatusBadge status={h.old_status} />
                      <span className="text-muted-foreground">&rarr;</span>
                      <StatusBadge status={h.new_status} />
                    </>
                  ) : h.new_status ? (
                    <>
                      <span className="text-muted-foreground">Set to</span>
                      <StatusBadge status={h.new_status} />
                    </>
                  ) : (
                    <span className="text-muted-foreground">
                      Attributes updated
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {formatTimestamp(h.changed_at)}
                  {h.changed_by ? ` by ${h.changed_by}` : ""}
                </p>
                {h.attribute_diff &&
                  typeof h.attribute_diff === "object" &&
                  Object.keys(h.attribute_diff).length > 0 && (
                    <pre className="text-xs bg-muted rounded p-2 mt-1 overflow-x-auto whitespace-pre-wrap">
                      {JSON.stringify(h.attribute_diff, null, 2)}
                    </pre>
                  )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Connected Edges Section ──────────────────────────────────

function ConnectedEdgesSection({
  entityId,
  edges,
  edgeTemplates,
  connectedEntities,
}: {
  entityId: string;
  edges: Edge[];
  edgeTemplates: EdgeTemplate[];
  connectedEntities: Record<string, Entity>;
}) {
  const templateMap = useMemo(() => {
    const map = new Map<string, EdgeTemplate>();
    for (const t of edgeTemplates) map.set(t.id, t);
    return map;
  }, [edgeTemplates]);

  // Group edges by template
  const grouped = useMemo(() => {
    const groups = new Map<
      string,
      { template: EdgeTemplate; edges: Array<{ edge: Edge; entity: Entity | null; direction: "outgoing" | "incoming" }> }
    >();

    for (const edge of edges) {
      const tmpl = templateMap.get(edge.template_id);
      if (!tmpl) continue;

      if (!groups.has(tmpl.id)) {
        groups.set(tmpl.id, { template: tmpl, edges: [] });
      }

      const isSource = edge.source_id === entityId;
      const connectedId = isSource ? edge.target_id : edge.source_id;
      const connectedEntity = connectedEntities[connectedId] ?? null;

      groups.get(tmpl.id)!.edges.push({
        edge,
        entity: connectedEntity,
        direction: isSource ? "outgoing" : "incoming",
      });
    }

    return Array.from(groups.values()).sort((a, b) =>
      a.template.name.localeCompare(b.template.name)
    );
  }, [edges, entityId, templateMap, connectedEntities]);

  if (grouped.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Connected Edges</CardTitle>
        <CardDescription>
          Relationships grouped by type
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {grouped.map(({ template, edges: groupEdges }) => (
            <div key={template.id}>
              <h4 className="text-xs font-medium text-muted-foreground mb-2">
                {template.name}
                <span className="ml-1 text-muted-foreground/60">
                  ({groupEdges.length})
                </span>
              </h4>
              <div className="space-y-1">
                {groupEdges.map(({ edge, entity, direction }) => (
                  <div
                    key={edge.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <span className="text-xs text-muted-foreground w-16 shrink-0">
                      {direction === "outgoing" ? "to" : "from"}
                    </span>
                    {entity ? (
                      <Link
                        href={`/entities/${entity.id}`}
                        className="text-primary hover:underline truncate"
                      >
                        {entity.short_id ? (
                          <span className="font-mono text-xs mr-1">
                            {entity.short_id}
                          </span>
                        ) : null}
                        {entity.name}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground truncate">
                        {direction === "outgoing"
                          ? edge.target_id
                          : edge.source_id}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Notes Section ────────────────────────────────────────────

function NotesSection({
  entityId,
  edges,
  edgeTemplates,
  connectedEntities,
  onNoteCreated,
}: {
  entityId: string;
  edges: Edge[];
  edgeTemplates: EdgeTemplate[];
  connectedEntities: Record<string, Entity>;
  onNoteCreated: () => void;
}) {
  const [noteText, setNoteText] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Find annotates edges pointing at this entity
  const annotatesTemplateId = useMemo(() => {
    return edgeTemplates.find((t) => t.slug === "annotates")?.id;
  }, [edgeTemplates]);

  const notes = useMemo(() => {
    if (!annotatesTemplateId) return [];
    return edges
      .filter(
        (e) =>
          e.template_id === annotatesTemplateId && e.target_id === entityId
      )
      .map((e) => ({
        edge: e,
        entity: connectedEntities[e.source_id] ?? null,
      }))
      .sort(
        (a, b) =>
          (b.entity?.created_at ?? 0) - (a.entity?.created_at ?? 0)
      );
  }, [edges, annotatesTemplateId, entityId, connectedEntities]);

  async function handleCreateNote() {
    if (!noteText.trim()) return;
    setCreating(true);
    setError(null);

    const result = await createNote(entityId, noteText.trim());
    setCreating(false);

    if (!result.success) {
      setError(result.error ?? "Failed to create note");
      return;
    }

    setNoteText("");
    onNoteCreated();
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <MessageSquarePlus className="size-4" />
          Notes
        </CardTitle>
        <CardDescription>
          Annotations and qualitative observations
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* New note form */}
          <div className="flex gap-2">
            <Textarea
              placeholder="Add a note..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              className="min-h-[60px] resize-none"
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.metaKey) {
                  handleCreateNote();
                }
              }}
            />
            <Button
              variant="outline"
              size="icon"
              onClick={handleCreateNote}
              disabled={creating || !noteText.trim()}
              className="shrink-0 self-end"
            >
              {creating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}

          {/* Existing notes */}
          {notes.length > 0 && (
            <div className="space-y-2 pt-2">
              {notes.map(({ edge, entity }) => {
                const attrs =
                  entity?.attributes &&
                  typeof entity.attributes === "object" &&
                  !Array.isArray(entity.attributes)
                    ? (entity.attributes as Record<string, string>)
                    : null;
                const content = attrs?.content ?? entity?.name ?? "—";
                return (
                  <div
                    key={edge.id}
                    className="rounded border p-3 text-sm space-y-1"
                  >
                    <p className="whitespace-pre-wrap">{content}</p>
                    <p className="text-xs text-muted-foreground">
                      {entity
                        ? formatDateTime(entity.created_at)
                        : "Unknown time"}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main Component ───────────────────────────────────────────

export function EntityDetailClient({
  entity: initialEntity,
  template,
  edges: initialEdges,
  edgeTemplates,
  connectedEntities: initialConnected,
  history: initialHistory,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  entity: Entity;
  template: EntityTemplate;
  edges: Edge[];
  edgeTemplates: EdgeTemplate[];
  connectedEntities: Record<string, Entity>;
  history: EntityHistory[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();
  const [entity, setEntity] = useState(initialEntity);
  const [edges, setEdges] = useState(initialEdges);
  const [connectedEntities, setConnectedEntities] = useState(initialConnected);
  const [history, setHistory] = useState(initialHistory);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const lifecycleStates = useMemo(() => {
    return (template.lifecycle_states as LifecycleState[] | null) || [];
  }, [template.lifecycle_states]);

  const refreshData = useCallback(async () => {
    const data = await fetchEntityDetail(entity.id);
    if (data) {
      setEntity(data.entity);
      setEdges(data.edges);
      setConnectedEntities(data.connectedEntities);
      setHistory(data.history);
    }
  }, [entity.id]);

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel(`entity-detail-${entity.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entities",
          filter: `id=eq.${entity.id}`,
        },
        () => {
          refreshData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "edges",
        },
        () => {
          refreshData();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, entity.id, companyId, refreshData]);

  async function handleStatusChange(newStatus: string) {
    setStatusUpdating(true);
    setStatusError(null);

    const result = await updateEntityStatus(entity.id, newStatus);

    if (!result.success) {
      setStatusError(result.error ?? "Status update failed");
    }

    setStatusUpdating(false);
  }

  return (
    <div className="space-y-6">
      {/* Back link + Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="mb-2 -ml-2"
          onClick={() => router.push("/entities")}
        >
          <ArrowLeft className="size-4 mr-1" />
          Entities
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {entity.short_id && (
                <span className="font-mono text-sm text-muted-foreground">
                  {entity.short_id}
                </span>
              )}
              <h1 className="text-2xl font-bold">{entity.name}</h1>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span style={template.color ? { color: template.color } : undefined}>
                {template.name}
              </span>
              <span>&middot;</span>
              <span title={new Date(entity.created_at).toISOString()}>
                Created {formatDate(entity.created_at)}
              </span>
              <span>&middot;</span>
              <span title={new Date(entity.updated_at).toISOString()}>
                Updated {formatDateTime(entity.updated_at)}
              </span>
            </div>
          </div>

          {/* Status transition */}
          <div className="flex items-center gap-2">
            <StatusBadge status={entity.status} />
            {lifecycleStates.length > 0 && (
              <Select
                value=""
                onValueChange={handleStatusChange}
                disabled={statusUpdating}
              >
                <SelectTrigger className="w-[160px]">
                  <SelectValue
                    placeholder={
                      statusUpdating ? "Updating..." : "Change status"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {lifecycleStates
                    .filter((s) => s.name !== entity.status)
                    .map((s) => (
                      <SelectItem key={s.name} value={s.name}>
                        {s.name.replace(/_/g, " ")}
                        {s.is_executing ? " (executing)" : ""}
                        {s.is_terminal ? " (terminal)" : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        {statusError && (
          <p className="text-sm text-destructive mt-2">{statusError}</p>
        )}
      </div>

      <Separator />

      {/* Main content — two columns on desktop */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column (2/3) */}
        <div className="space-y-6 lg:col-span-2">
          {/* Attributes */}
          {entity.attributes &&
            typeof entity.attributes === "object" &&
            !Array.isArray(entity.attributes) &&
            Object.keys(entity.attributes).length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Attributes</CardTitle>
                </CardHeader>
                <CardContent>
                  <AttributeSection
                    schema={template.attribute_schema}
                    data={entity.attributes}
                  />
                </CardContent>
              </Card>
            )}

          {/* Learning Loop */}
          <LearningLoopSection entity={entity} />

          {/* Input Data */}
          <DataSection
            label="Input Data"
            data={entity.input_data}
            schema={template.input_schema}
          />

          {/* Output Data */}
          <DataSection
            label="Output Data"
            data={entity.output_data}
            schema={template.output_schema}
          />

          {/* Notes */}
          <NotesSection
            entityId={entity.id}
            edges={edges}
            edgeTemplates={edgeTemplates}
            connectedEntities={connectedEntities}
            onNoteCreated={refreshData}
          />
        </div>

        {/* Right column (1/3) */}
        <div className="space-y-6">
          {/* Meta info */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                {entity.assignee_type && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Assignee
                    </dt>
                    <dd>
                      {entity.assignee_type}
                      {entity.assignee_id ? `: ${entity.assignee_id}` : ""}
                    </dd>
                  </>
                )}
                {entity.version !== null && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Version
                    </dt>
                    <dd>{entity.version}</dd>
                  </>
                )}
                {entity.parent_id && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Parent
                    </dt>
                    <dd>
                      <Link
                        href={`/entities/${entity.parent_id}`}
                        className="text-primary hover:underline"
                      >
                        {entity.parent_id.slice(0, 12)}...
                      </Link>
                    </dd>
                  </>
                )}
                {entity.created_by && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Created By
                    </dt>
                    <dd>{entity.created_by}</dd>
                  </>
                )}
                <dt className="text-xs font-medium text-muted-foreground">
                  Template
                </dt>
                <dd>
                  <span style={template.color ? { color: template.color } : undefined}>
                    {template.name}
                  </span>
                  {template.description && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {template.description}
                    </p>
                  )}
                </dd>
                {template.requires_prediction && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Requires Prediction
                    </dt>
                    <dd>
                      <Badge variant="outline" className="text-xs">
                        Yes — prediction required before execution
                      </Badge>
                    </dd>
                  </>
                )}
                {template.has_guardrails && (
                  <>
                    <dt className="text-xs font-medium text-muted-foreground">
                      Has Guardrails
                    </dt>
                    <dd>
                      <Badge variant="outline" className="text-xs">
                        Yes
                      </Badge>
                    </dd>
                  </>
                )}
                {entity.guardrail_metrics &&
                  typeof entity.guardrail_metrics === "object" &&
                  Object.keys(entity.guardrail_metrics).length > 0 && (
                    <>
                      <dt className="text-xs font-medium text-muted-foreground">
                        Guardrail Metrics
                      </dt>
                      <dd>
                        <pre className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                          {JSON.stringify(entity.guardrail_metrics, null, 2)}
                        </pre>
                      </dd>
                    </>
                  )}
              </dl>
            </CardContent>
          </Card>

          {/* Connected Edges */}
          <ConnectedEdgesSection
            entityId={entity.id}
            edges={edges}
            edgeTemplates={edgeTemplates}
            connectedEntities={connectedEntities}
          />

          {/* History */}
          <HistoryTimeline history={history} />
        </div>
      </div>
    </div>
  );
}
