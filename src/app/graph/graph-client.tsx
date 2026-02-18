"use client";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge as FlowEdge,
  type NodeMouseHandler,
  MarkerType,
  Panel,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, RotateCcw, Maximize2 } from "lucide-react";
import type {
  Entity,
  Edge,
  EntityTemplate,
  EdgeTemplate,
} from "@/lib/supabase";

// ── Types ──────────────────────────────────────────────────

interface GraphClientProps {
  initialEntities: Entity[];
  initialEdges: Edge[];
  entityTemplates: EntityTemplate[];
  edgeTemplates: EdgeTemplate[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}

type EntityNode = Node<{
  label: string;
  shortId: string | null;
  status: string | null;
  templateName: string;
  templateColor: string;
  connectionCount: number;
}>;

// ── Layout helpers ─────────────────────────────────────────

function computeForceLayout(
  entities: Entity[],
  edges: Edge[],
  templateMap: Map<string, EntityTemplate>
): EntityNode[] {
  // Count connections per entity
  const connectionCount = new Map<string, number>();
  for (const e of edges) {
    connectionCount.set(e.source_id, (connectionCount.get(e.source_id) || 0) + 1);
    connectionCount.set(e.target_id, (connectionCount.get(e.target_id) || 0) + 1);
  }

  // Group entities by template for cluster layout
  const templateGroups = new Map<string, Entity[]>();
  for (const entity of entities) {
    const group = templateGroups.get(entity.template_id) || [];
    group.push(entity);
    templateGroups.set(entity.template_id, group);
  }

  const nodes: EntityNode[] = [];
  let groupIndex = 0;
  const groupCount = templateGroups.size;

  for (const [templateId, group] of templateGroups) {
    const template = templateMap.get(templateId);
    const templateName = template?.name || "Unknown";
    const templateColor = template?.color || "#6b7280";

    // Place each group in a circle arrangement
    const groupAngle = (2 * Math.PI * groupIndex) / Math.max(groupCount, 1);
    const groupRadius = Math.max(300, groupCount * 80);
    const groupCenterX = Math.cos(groupAngle) * groupRadius;
    const groupCenterY = Math.sin(groupAngle) * groupRadius;

    for (let i = 0; i < group.length; i++) {
      const entity = group[i];
      const count = connectionCount.get(entity.id) || 0;

      // Spread within group
      const innerAngle = (2 * Math.PI * i) / Math.max(group.length, 1);
      const innerRadius = Math.min(200, group.length * 15);

      nodes.push({
        id: entity.id,
        position: {
          x: groupCenterX + Math.cos(innerAngle) * innerRadius,
          y: groupCenterY + Math.sin(innerAngle) * innerRadius,
        },
        data: {
          label: entity.name,
          shortId: entity.short_id,
          status: entity.status,
          templateName,
          templateColor,
          connectionCount: count,
        },
        style: {
          background: templateColor + "20",
          border: `2px solid ${templateColor}`,
          borderRadius: "8px",
          padding: "8px 12px",
          fontSize: Math.max(10, Math.min(14, 10 + count)),
          color: "#e5e7eb",
          width: Math.max(120, Math.min(200, 120 + count * 10)),
          cursor: "pointer",
        },
      });
    }
    groupIndex++;
  }

  return nodes;
}

function buildFlowEdges(
  edges: Edge[],
  edgeTemplateMap: Map<string, EdgeTemplate>,
  entitySet: Set<string>
): FlowEdge[] {
  const behaviorStyles: Record<string, { stroke: string; strokeDasharray?: string }> = {
    reinforcing: { stroke: "#22c55e" },
    balancing: { stroke: "#f59e0b" },
    constraining: { stroke: "#ef4444", strokeDasharray: "5 5" },
    triggering: { stroke: "#8b5cf6" },
  };

  return edges
    .filter((e) => entitySet.has(e.source_id) && entitySet.has(e.target_id))
    .map((edge) => {
      const template = edgeTemplateMap.get(edge.template_id);
      const behavior = template?.edge_behavior || "";
      const style = behaviorStyles[behavior] || { stroke: "#4b5563" };

      return {
        id: edge.id,
        source: edge.source_id,
        target: edge.target_id,
        label: template?.name || "",
        style: {
          stroke: style.stroke,
          strokeDasharray: style.strokeDasharray,
          strokeWidth: 1.5,
        },
        labelStyle: {
          fill: "#9ca3af",
          fontSize: 10,
        },
        labelBgStyle: {
          fill: "#1f2937",
          fillOpacity: 0.8,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: style.stroke,
          width: 16,
          height: 16,
        },
        animated: behavior === "triggering",
      };
    });
}

// ── Custom node component ──────────────────────────────────

function EntityNodeLabel({
  data,
}: {
  data: EntityNode["data"];
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1.5">
        {data.shortId && (
          <span className="font-mono text-[10px] opacity-60">{data.shortId}</span>
        )}
        <span className="truncate font-medium text-xs">{data.label}</span>
      </div>
      <div className="flex items-center gap-1">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: data.templateColor }}
        />
        <span className="text-[9px] opacity-50">{data.templateName}</span>
        {data.status && (
          <Badge
            variant="outline"
            className="ml-auto h-4 px-1 text-[8px]"
          >
            {data.status}
          </Badge>
        )}
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────

export function GraphClient({
  initialEntities,
  initialEdges,
  entityTemplates,
  edgeTemplates,
  supabaseUrl,
  supabaseKey,
  companyId,
}: GraphClientProps) {
  const router = useRouter();

  // Template maps for lookups
  const entityTemplateMap = useMemo(
    () => new Map(entityTemplates.map((t) => [t.id, t])),
    [entityTemplates]
  );
  const edgeTemplateMap = useMemo(
    () => new Map(edgeTemplates.map((t) => [t.id, t])),
    [edgeTemplates]
  );

  // Filter state
  const [templateFilter, setTemplateFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [edgeTypeFilter, setEdgeTypeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Data state
  const [entities, setEntities] = useState(initialEntities);
  const [dataEdges, setDataEdges] = useState(initialEdges);

  // Get unique statuses from entities
  const statuses = useMemo(() => {
    const set = new Set<string>();
    for (const e of entities) {
      if (e.status) set.add(e.status);
    }
    return Array.from(set).sort();
  }, [entities]);

  // Filter entities
  const filteredEntities = useMemo(() => {
    let result = entities;
    if (templateFilter !== "all") {
      result = result.filter((e) => e.template_id === templateFilter);
    }
    if (statusFilter !== "all") {
      result = result.filter((e) => e.status === statusFilter);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.short_id?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [entities, templateFilter, statusFilter, searchQuery]);

  // Filter edges by type and by visible entities
  const filteredEdges = useMemo(() => {
    let result = dataEdges;
    if (edgeTypeFilter !== "all") {
      result = result.filter((e) => e.template_id === edgeTypeFilter);
    }
    return result;
  }, [dataEdges, edgeTypeFilter]);

  const entitySet = useMemo(
    () => new Set(filteredEntities.map((e) => e.id)),
    [filteredEntities]
  );

  // Build React Flow nodes and edges
  const flowNodes = useMemo(
    () => computeForceLayout(filteredEntities, filteredEdges, entityTemplateMap),
    [filteredEntities, filteredEdges, entityTemplateMap]
  );

  const flowEdges = useMemo(
    () => buildFlowEdges(filteredEdges, edgeTemplateMap, entitySet),
    [filteredEdges, edgeTemplateMap, entitySet]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(flowNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(flowEdges);

  // Update nodes/edges when filters change
  useEffect(() => {
    setNodes(flowNodes);
    setEdges(flowEdges);
  }, [flowNodes, flowEdges, setNodes, setEdges]);

  // Real-time subscriptions
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);

    const entityChannel = client
      .channel("graph-entities")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entities",
          filter: `company_id=eq.${companyId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setEntities((prev) => [...prev, payload.new as Entity]);
          } else if (payload.eventType === "UPDATE") {
            setEntities((prev) =>
              prev.map((e) =>
                e.id === (payload.new as Entity).id ? (payload.new as Entity) : e
              )
            );
          } else if (payload.eventType === "DELETE") {
            setEntities((prev) =>
              prev.filter((e) => e.id !== (payload.old as { id: string }).id)
            );
          }
        }
      )
      .subscribe();

    const edgeChannel = client
      .channel("graph-edges")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "edges",
          filter: `company_id=eq.${companyId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setDataEdges((prev) => [...prev, payload.new as Edge]);
          } else if (payload.eventType === "UPDATE") {
            setDataEdges((prev) =>
              prev.map((e) =>
                e.id === (payload.new as Edge).id ? (payload.new as Edge) : e
              )
            );
          } else if (payload.eventType === "DELETE") {
            setDataEdges((prev) =>
              prev.filter((e) => e.id !== (payload.old as { id: string }).id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(entityChannel);
      client.removeChannel(edgeChannel);
    };
  }, [supabaseUrl, supabaseKey, companyId]);

  // Click node → navigate to entity detail
  const onNodeClick: NodeMouseHandler = useCallback(
    (_event, node) => {
      router.push(`/entities/${node.id}`);
    },
    [router]
  );

  // Reset filters
  const resetFilters = useCallback(() => {
    setTemplateFilter("all");
    setStatusFilter("all");
    setEdgeTypeFilter("all");
    setSearchQuery("");
  }, []);

  const hasFilters =
    templateFilter !== "all" ||
    statusFilter !== "all" ||
    edgeTypeFilter !== "all" ||
    searchQuery !== "";

  return (
    <div className="flex h-[calc(100vh-5rem)] flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Graph</h1>
          <p className="text-sm text-muted-foreground">
            {filteredEntities.length} entities, {flowEdges.length} connections
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search entities..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 w-56 pl-8"
          />
        </div>

        <Select value={templateFilter} onValueChange={setTemplateFilter}>
          <SelectTrigger className="h-9 w-44">
            <SelectValue placeholder="Template type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All templates</SelectItem>
            {entityTemplates.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                <span className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: t.color || "#6b7280" }}
                  />
                  {t.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {statuses.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={edgeTypeFilter} onValueChange={setEdgeTypeFilter}>
          <SelectTrigger className="h-9 w-44">
            <SelectValue placeholder="Edge type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All edge types</SelectItem>
            {edgeTemplates.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="h-9"
          >
            <RotateCcw className="mr-1 h-3 w-3" />
            Reset
          </Button>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="font-medium">Nodes:</span>
        {entityTemplates.map((t) => (
          <span key={t.id} className="flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: t.color || "#6b7280" }}
            />
            {t.name}
          </span>
        ))}
        <span className="mx-2 text-border">|</span>
        <span className="font-medium">Edges:</span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 bg-green-500" />
          reinforcing
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 bg-amber-500" />
          balancing
        </span>
        <span className="flex items-center gap-1">
          <span
            className="inline-block h-0.5 w-4"
            style={{
              backgroundImage:
                "repeating-linear-gradient(90deg, #ef4444, #ef4444 3px, transparent 3px, transparent 6px)",
            }}
          />
          constraining
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 bg-violet-500" />
          triggering
        </span>
      </div>

      {/* Graph */}
      <div className="flex-1 rounded-lg border border-border overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={onNodeClick}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.1}
          maxZoom={3}
          proOptions={{ hideAttribution: true }}
          colorMode="dark"
          nodesDraggable
          nodesConnectable={false}
        >
          <Background color="#374151" gap={24} size={1} />
          <Controls
            showInteractive={false}
            className="!bg-card !border-border !shadow-lg [&>button]:!bg-card [&>button]:!border-border [&>button]:!text-foreground [&>button:hover]:!bg-muted"
          />
          <MiniMap
            nodeColor={(node) => {
              const data = node.data as EntityNode["data"];
              return data?.templateColor || "#6b7280";
            }}
            maskColor="rgba(0,0,0,0.7)"
            className="!bg-card !border-border"
          />
          {filteredEntities.length === 0 && (
            <Panel position="top-center">
              <div className="rounded-lg bg-card px-4 py-3 text-sm text-muted-foreground border border-border mt-8">
                No entities match the current filters.
              </div>
            </Panel>
          )}
        </ReactFlow>
      </div>
    </div>
  );
}
