"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Badge } from "@/components/ui/badge";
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
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Loader2,
} from "lucide-react";
import type { EntityTemplate } from "./actions";
import { fetchEntityTemplatesList } from "./actions";

type SortField = "name" | "slug" | "requires_prediction" | "updated_at";
type SortDir = "asc" | "desc";

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function countSchemaProps(schema: unknown): number {
  if (!schema || typeof schema !== "object") return 0;
  const s = schema as Record<string, unknown>;
  if (s.type === "object" && s.properties && typeof s.properties === "object") {
    return Object.keys(s.properties as object).length;
  }
  return 0;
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

export function EntityTemplatesClient({
  initialTemplates,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  initialTemplates: EntityTemplate[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();
  const [templates, setTemplates] = useState(initialTemplates);
  const [loading, setLoading] = useState(false);

  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchEntityTemplatesList();
      setTemplates(data);
    } finally {
      setLoading(false);
    }
  }, []);

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel("entity-templates-list")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entity_templates",
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          loadTemplates();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, loadTemplates]);

  const sortedTemplates = useMemo(() => {
    const copy = [...templates];
    copy.sort((a, b) => {
      let aVal: string | number | boolean | null;
      let bVal: string | number | boolean | null;

      switch (sortField) {
        case "name":
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
          break;
        case "slug":
          aVal = a.slug.toLowerCase();
          bVal = b.slug.toLowerCase();
          break;
        case "requires_prediction":
          aVal = a.requires_prediction ? 1 : 0;
          bVal = b.requires_prediction ? 1 : 0;
          break;
        case "updated_at":
        default:
          aVal = a.updated_at;
          bVal = b.updated_at;
          break;
      }

      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [templates, sortField, sortDir]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Entity Templates</h1>
          <p className="mt-1 text-muted-foreground">
            Define entity types, schemas, and lifecycle states.
          </p>
        </div>
        <div className="text-sm text-muted-foreground">
          {loading && <Loader2 className="inline size-4 animate-spin mr-1" />}
          {templates.length} {templates.length === 1 ? "template" : "templates"}
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <SortButton
                  field="name"
                  currentField={sortField}
                  currentDir={sortDir}
                  onSort={handleSort}
                >
                  Name
                </SortButton>
              </TableHead>
              <TableHead className="w-[120px]">
                <SortButton
                  field="slug"
                  currentField={sortField}
                  currentDir={sortDir}
                  onSort={handleSort}
                >
                  Slug
                </SortButton>
              </TableHead>
              <TableHead className="w-[80px]">Attrs</TableHead>
              <TableHead className="w-[80px]">States</TableHead>
              <TableHead className="w-[100px]">
                <SortButton
                  field="requires_prediction"
                  currentField={sortField}
                  currentDir={sortDir}
                  onSort={handleSort}
                >
                  Prediction
                </SortButton>
              </TableHead>
              <TableHead className="w-[140px]">
                <SortButton
                  field="updated_at"
                  currentField={sortField}
                  currentDir={sortDir}
                  onSort={handleSort}
                >
                  Updated
                </SortButton>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && templates.length === 0 ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                </TableRow>
              ))
            ) : sortedTemplates.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-muted-foreground"
                >
                  No entity templates found.
                </TableCell>
              </TableRow>
            ) : (
              sortedTemplates.map((t) => {
                const attrCount = countSchemaProps(t.attribute_schema);
                const stateCount = Array.isArray(t.lifecycle_states)
                  ? t.lifecycle_states.length
                  : 0;

                return (
                  <TableRow
                    key={t.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/entity-templates/${t.id}`)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {t.icon && <span>{t.icon}</span>}
                        <div>
                          <span className="font-medium">{t.name}</span>
                          {t.description && (
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                              {t.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      {t.slug}
                    </TableCell>
                    <TableCell className="text-sm tabular-nums">
                      {attrCount}
                    </TableCell>
                    <TableCell className="text-sm tabular-nums">
                      {stateCount}
                    </TableCell>
                    <TableCell>
                      {t.requires_prediction ? (
                        <Badge variant="default" className="text-xs">
                          Required
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs">
                          No
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell
                      className="text-sm text-muted-foreground"
                      title={new Date(t.updated_at).toISOString()}
                    >
                      {formatDateTime(t.updated_at)}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
