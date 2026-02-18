"use client";

import { useCallback, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { SchemaFormField } from "@/components/schema-form-field";
import { validateAttributes } from "@/lib/schema-validator";
import type { EntityTemplate } from "@/lib/supabase";
import {
  createNewEntity,
  generateNextShortId,
  bulkCreateEntities,
} from "./actions";

interface LifecycleState {
  name: string;
  is_executing: boolean;
  is_terminal?: boolean;
}

interface SchemaProperty {
  type?: string;
  enum?: string[];
  items?: SchemaProperty;
  properties?: Record<string, SchemaProperty>;
  required?: string[];
}

type Mode = "single" | "bulk";

export function EntityCreateClient({
  templates,
}: {
  templates: EntityTemplate[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("single");

  // ── Single mode state ──
  const [templateId, setTemplateId] = useState<string>("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [shortId, setShortId] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [attributes, setAttributes] = useState<Record<string, unknown>>({});
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // ── Bulk mode state ──
  const [bulkTemplateId, setBulkTemplateId] = useState<string>("");
  const [bulkText, setBulkText] = useState("");
  const [bulkCreating, setBulkCreating] = useState(false);
  const [bulkResult, setBulkResult] = useState<{
    created: number;
    errors: string[];
  } | null>(null);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === templateId) ?? null,
    [templates, templateId]
  );

  const bulkSelectedTemplate = useMemo(
    () => templates.find((t) => t.id === bulkTemplateId) ?? null,
    [templates, bulkTemplateId]
  );

  const lifecycleStates = useMemo(() => {
    if (!selectedTemplate) return [];
    return (selectedTemplate.lifecycle_states as LifecycleState[] | null) ?? [];
  }, [selectedTemplate]);

  const bulkLifecycleStates = useMemo(() => {
    if (!bulkSelectedTemplate) return [];
    return (bulkSelectedTemplate.lifecycle_states as LifecycleState[] | null) ?? [];
  }, [bulkSelectedTemplate]);

  const attrSchema = useMemo(() => {
    if (!selectedTemplate?.attribute_schema) return null;
    const s = selectedTemplate.attribute_schema as SchemaProperty;
    if (s.type !== "object" || !s.properties) return null;
    return s;
  }, [selectedTemplate]);

  const requiresPrediction = selectedTemplate?.requires_prediction ?? false;

  // Auto-generate short_id when template changes
  const handleTemplateChange = useCallback(
    async (newTemplateId: string) => {
      setTemplateId(newTemplateId);
      setAttributes({});
      setStatus("");
      setShortId("");
      setError(null);
      setValidationErrors([]);

      const tmpl = templates.find((t) => t.id === newTemplateId);
      if (tmpl) {
        // Auto-select first non-terminal status
        const states = (tmpl.lifecycle_states as LifecycleState[] | null) ?? [];
        const firstState = states.find((s) => !s.is_terminal);
        if (firstState) setStatus(firstState.name);

        // Auto-generate short_id
        try {
          const nextId = await generateNextShortId(tmpl.slug);
          setShortId(nextId);
        } catch {
          // Non-critical — user can type one manually
        }
      }
    },
    [templates]
  );

  function updateAttribute(key: string, value: unknown) {
    setAttributes((prev) => {
      const next = { ...prev };
      if (value === undefined || value === null || value === "") {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!templateId || !name.trim()) return;

    setCreating(true);
    setError(null);
    setValidationErrors([]);

    // Validate attributes against schema
    if (attrSchema) {
      const result = validateAttributes(
        attrSchema as Record<string, unknown>,
        Object.keys(attributes).length > 0 ? attributes : {}
      );
      if (!result.valid) {
        setValidationErrors(result.errors);
        setCreating(false);
        return;
      }
    }

    const result = await createNewEntity({
      templateId,
      name: name.trim(),
      status: status || "draft",
      attributes,
      shortId: shortId || undefined,
      hypothesis: hypothesis || undefined,
    });

    setCreating(false);

    if (!result.success) {
      setError(result.error ?? "Failed to create entity");
      return;
    }

    // Navigate to the new entity
    router.push(`/entities/${result.entityId}`);
  }

  // ── Bulk mode handlers ──

  const [bulkStatus, setBulkStatus] = useState("");

  async function handleBulkSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkTemplateId || !bulkText.trim()) return;

    setBulkCreating(true);
    setBulkResult(null);

    // Parse markdown: each line starting with - or * or a number is an entry
    const lines = bulkText.split("\n").filter((l) => l.trim());
    const entries = lines.map((line) => {
      // Strip markdown list markers: "- ", "* ", "1. ", "1) "
      const cleaned = line.replace(/^\s*[-*]\s+/, "").replace(/^\s*\d+[.)]\s+/, "").trim();
      return { name: cleaned };
    }).filter((e) => e.name.length > 0);

    if (entries.length === 0) {
      setBulkResult({ created: 0, errors: ["No valid entries found"] });
      setBulkCreating(false);
      return;
    }

    const effectiveStatus = bulkStatus || (() => {
      const states = bulkLifecycleStates;
      return states.find((s) => !s.is_terminal)?.name ?? "draft";
    })();

    const result = await bulkCreateEntities({
      templateId: bulkTemplateId,
      entries,
      defaultStatus: effectiveStatus,
    });

    setBulkResult(result);
    setBulkCreating(false);

    if (result.success && result.created > 0) {
      // Clear the form after successful bulk create
      setBulkText("");
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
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
        <h1 className="text-2xl font-bold">Create Entity</h1>
        <p className="mt-1 text-muted-foreground">
          Create a new entity from a template with dynamic attributes.
        </p>
      </div>

      {/* Mode toggle */}
      <div className="flex gap-2">
        <Button
          variant={mode === "single" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("single")}
        >
          <Plus className="size-4 mr-1" />
          Single
        </Button>
        <Button
          variant={mode === "bulk" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("bulk")}
        >
          <FileText className="size-4 mr-1" />
          Bulk
        </Button>
      </div>

      <Separator />

      {/* ── Single Creation Form ── */}
      {mode === "single" && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Template selector */}
          <div className="space-y-2">
            <Label htmlFor="template">Template Type</Label>
            <Select value={templateId} onValueChange={handleTemplateChange}>
              <SelectTrigger id="template">
                <SelectValue placeholder="Select a template..." />
              </SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <span
                      className="inline-block size-2 rounded-full mr-2"
                      style={{ backgroundColor: t.color ?? "#888" }}
                    />
                    {t.name}
                    {t.description && (
                      <span className="text-muted-foreground ml-2 text-xs">
                        — {t.description.length > 50
                          ? t.description.slice(0, 47) + "..."
                          : t.description}
                      </span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedTemplate && (
            <>
              {/* Core fields */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Core Fields</CardTitle>
                  <CardDescription>
                    Name, status, and identity for the new{" "}
                    {selectedTemplate.name.toLowerCase()}.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="name">
                        Name <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={`Enter ${selectedTemplate.name.toLowerCase()} name`}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="short_id">Short ID</Label>
                      <Input
                        id="short_id"
                        value={shortId}
                        onChange={(e) => setShortId(e.target.value)}
                        placeholder="Auto-generated"
                        className="font-mono"
                      />
                      <p className="text-xs text-muted-foreground">
                        Auto-assigned. Override if needed.
                      </p>
                    </div>
                  </div>

                  {lifecycleStates.length > 0 && (
                    <div className="space-y-2">
                      <Label htmlFor="status">Initial Status</Label>
                      <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger id="status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          {lifecycleStates.map((s) => (
                            <SelectItem key={s.name} value={s.name}>
                              {s.name.replace(/_/g, " ")}
                              {s.is_executing ? " (executing)" : ""}
                              {s.is_terminal ? " (terminal)" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {requiresPrediction && (
                    <div className="space-y-2">
                      <Label htmlFor="hypothesis">Hypothesis</Label>
                      <Textarea
                        id="hypothesis"
                        value={hypothesis}
                        onChange={(e) => setHypothesis(e.target.value)}
                        placeholder="What do you expect to happen?"
                        className="min-h-[60px]"
                      />
                      <p className="text-xs text-muted-foreground">
                        This template requires a prediction before executing.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Dynamic attributes */}
              {attrSchema && attrSchema.properties && Object.keys(attrSchema.properties).length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Attributes</CardTitle>
                    <CardDescription>
                      Template-defined fields for{" "}
                      {selectedTemplate.name.toLowerCase()}.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {Object.entries(attrSchema.properties).map(
                      ([key, propSchema]) => (
                        <SchemaFormField
                          key={key}
                          name={key}
                          schema={propSchema as Record<string, unknown>}
                          value={attributes[key]}
                          onChange={(v) => updateAttribute(key, v)}
                          required={attrSchema.required?.includes(key)}
                        />
                      )
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Validation errors */}
              {validationErrors.length > 0 && (
                <div className="rounded border border-destructive p-3 space-y-1">
                  <p className="text-sm font-medium text-destructive">
                    Validation errors:
                  </p>
                  {validationErrors.map((err, i) => (
                    <p key={i} className="text-sm text-destructive">
                      {err}
                    </p>
                  ))}
                </div>
              )}

              {/* Submit error */}
              {error && (
                <p className="text-sm text-destructive">{error}</p>
              )}

              {/* Submit */}
              <div className="flex gap-3">
                <Button type="submit" disabled={creating || !name.trim()}>
                  {creating ? (
                    <>
                      <Loader2 className="size-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus className="size-4 mr-1" />
                      Create {selectedTemplate.name}
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/entities")}
                >
                  Cancel
                </Button>
              </div>
            </>
          )}
        </form>
      )}

      {/* ── Bulk Creation Form ── */}
      {mode === "bulk" && (
        <form onSubmit={handleBulkSubmit} className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Bulk Create</CardTitle>
              <CardDescription>
                Create multiple entities at once. Enter one name per line.
                Supports markdown list syntax (- item, * item, 1. item).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="bulk-template">Template Type</Label>
                <Select
                  value={bulkTemplateId}
                  onValueChange={(v) => {
                    setBulkTemplateId(v);
                    setBulkResult(null);
                    const tmpl = templates.find((t) => t.id === v);
                    if (tmpl) {
                      const states = (tmpl.lifecycle_states as LifecycleState[] | null) ?? [];
                      const first = states.find((s) => !s.is_terminal);
                      if (first) setBulkStatus(first.name);
                    }
                  }}
                >
                  <SelectTrigger id="bulk-template">
                    <SelectValue placeholder="Select a template..." />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        <span
                          className="inline-block size-2 rounded-full mr-2"
                          style={{ backgroundColor: t.color ?? "#888" }}
                        />
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {bulkSelectedTemplate && bulkLifecycleStates.length > 0 && (
                <div className="space-y-2">
                  <Label htmlFor="bulk-status">Default Status</Label>
                  <Select value={bulkStatus} onValueChange={setBulkStatus}>
                    <SelectTrigger id="bulk-status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {bulkLifecycleStates.map((s) => (
                        <SelectItem key={s.name} value={s.name}>
                          {s.name.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="bulk-text">Entities (one per line)</Label>
                <Textarea
                  id="bulk-text"
                  value={bulkText}
                  onChange={(e) => {
                    setBulkText(e.target.value);
                    setBulkResult(null);
                  }}
                  placeholder={`- First entity name\n- Second entity name\n- Third entity name`}
                  className="min-h-[200px] font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  {bulkText.split("\n").filter((l) => l.trim()).length} entries
                  detected. Short IDs will be auto-assigned.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Bulk result */}
          {bulkResult && (
            <div
              className={`rounded border p-3 space-y-1 ${
                bulkResult.errors.length > 0
                  ? "border-destructive"
                  : "border-green-600"
              }`}
            >
              <p className="text-sm font-medium">
                Created {bulkResult.created} entities.
                {bulkResult.errors.length > 0 &&
                  ` ${bulkResult.errors.length} errors.`}
              </p>
              {bulkResult.errors.map((err, i) => (
                <p key={i} className="text-sm text-destructive">
                  {err}
                </p>
              ))}
            </div>
          )}

          <div className="flex gap-3">
            <Button
              type="submit"
              disabled={bulkCreating || !bulkTemplateId || !bulkText.trim()}
            >
              {bulkCreating ? (
                <>
                  <Loader2 className="size-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="size-4 mr-1" />
                  Create All
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/entities")}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
