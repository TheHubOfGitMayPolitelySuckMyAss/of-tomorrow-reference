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
import type { ProcessTemplate } from "./actions";
import { fetchProcessTemplatesList } from "./actions";

type SortField = "name" | "version" | "is_sop" | "created_at" | "updated_at";
type SortDir = "asc" | "desc";

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

interface StepDef {
  id: string;
  name: string;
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

export function ProcessTemplatesClient({
  initialTemplates,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  initialTemplates: ProcessTemplate[];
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
      const data = await fetchProcessTemplatesList();
      setTemplates(data);
    } finally {
      setLoading(false);
    }
  }, []);

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel("process-templates-list")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "process_templates",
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
        case "version":
          aVal = a.version ?? 0;
          bVal = b.version ?? 0;
          break;
        case "is_sop":
          aVal = a.is_sop ? 1 : 0;
          bVal = b.is_sop ? 1 : 0;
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
  }, [templates, sortField, sortDir]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  function getStepCount(t: ProcessTemplate): number {
    if (!t.steps || !Array.isArray(t.steps)) return 0;
    return (t.steps as unknown as StepDef[]).length;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Process Templates</h1>
          <p className="mt-1 text-muted-foreground">
            Define and manage reusable workflow blueprints.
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
              <TableHead className="w-[120px]">Slug</TableHead>
              <TableHead className="w-[80px]">
                <SortButton
                  field="version"
                  currentField={sortField}
                  currentDir={sortDir}
                  onSort={handleSort}
                >
                  Version
                </SortButton>
              </TableHead>
              <TableHead className="w-[80px]">Steps</TableHead>
              <TableHead className="w-[100px]">
                <SortButton
                  field="is_sop"
                  currentField={sortField}
                  currentDir={sortDir}
                  onSort={handleSort}
                >
                  SOP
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
                  <TableCell>
                    <Skeleton className="h-4 w-40" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-12" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-12" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-16" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                </TableRow>
              ))
            ) : sortedTemplates.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-muted-foreground"
                >
                  No process templates found.
                </TableCell>
              </TableRow>
            ) : (
              sortedTemplates.map((t) => (
                <TableRow
                  key={t.id}
                  className="cursor-pointer"
                  onClick={() => router.push(`/process-templates/${t.id}`)}
                >
                  <TableCell>
                    <div>
                      <span className="font-medium">{t.name}</span>
                      {t.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                          {t.description}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground font-mono">
                    {t.slug}
                  </TableCell>
                  <TableCell className="text-sm tabular-nums">
                    v{t.version ?? 1}
                  </TableCell>
                  <TableCell className="text-sm tabular-nums">
                    {getStepCount(t)}
                  </TableCell>
                  <TableCell>
                    {t.is_sop ? (
                      <Badge variant="default" className="text-xs">
                        SOP {t.sop_confidence != null && `(${t.sop_confidence})`}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs">
                        Draft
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
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
