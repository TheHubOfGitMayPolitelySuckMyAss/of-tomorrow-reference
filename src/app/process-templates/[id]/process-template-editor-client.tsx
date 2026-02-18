"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Loader2,
  Plus,
  Save,
  Trash2,
  GitBranch,
  Shield,
  X,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type {
  ProcessTemplate,
  EntityTemplate,
  StepDef,
} from "./actions";
import {
  fetchProcessTemplateDetail,
  updateProcessTemplate,
  forkProcessTemplate,
  promoteToSop,
} from "./actions";

// ── Helpers ──────────────────────────────────────────────────

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function generateStepId(): string {
  return `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function stepsFromJson(json: unknown): StepDef[] {
  if (!json || !Array.isArray(json)) return [];
  return json as StepDef[];
}

// ── Step Editor Card ─────────────────────────────────────────

function StepCard({
  step,
  index,
  totalSteps,
  entityTemplates,
  onUpdate,
  onRemove,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragOver,
  onDrop,
  isDragTarget,
}: {
  step: StepDef;
  index: number;
  totalSteps: number;
  entityTemplates: EntityTemplate[];
  onUpdate: (updates: Partial<StepDef>) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  isDragTarget: boolean;
}) {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`rounded-lg border p-4 transition-all ${
        isDragTarget
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : "border-border hover:border-muted-foreground/40"
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Drag handle + reorder */}
        <div className="flex flex-col items-center gap-1 pt-1">
          <GripVertical className="size-4 text-muted-foreground/60 cursor-grab active:cursor-grabbing" />
          <div className="flex flex-col gap-0.5">
            <button
              type="button"
              disabled={index === 0}
              onClick={onMoveUp}
              className="text-muted-foreground/60 hover:text-foreground disabled:opacity-20 disabled:cursor-not-allowed"
            >
              <ChevronUp className="size-3" />
            </button>
            <button
              type="button"
              disabled={index === totalSteps - 1}
              onClick={onMoveDown}
              className="text-muted-foreground/60 hover:text-foreground disabled:opacity-20 disabled:cursor-not-allowed"
            >
              <ChevronDown className="size-3" />
            </button>
          </div>
        </div>

        {/* Step fields */}
        <div className="flex-1 space-y-3">
          {/* Row 1: name + entity template */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                Step Name
              </Label>
              <Input
                value={step.name}
                onChange={(e) => onUpdate({ name: e.target.value })}
                placeholder="Step name"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                Entity Template
              </Label>
              <Select
                value={step.entity_template ?? "__none__"}
                onValueChange={(v) =>
                  onUpdate({
                    entity_template: v === "__none__" ? undefined : v,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select template" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {entityTemplates.map((et) => (
                    <SelectItem key={et.id} value={et.id}>
                      {et.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Row 2: routing config */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Routing</Label>
            <div className="flex gap-2">
              <Select
                value={step.routing}
                onValueChange={(v) =>
                  onUpdate({ routing: v as "static" | "llm" })
                }
              >
                <SelectTrigger className="w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="static">Static</SelectItem>
                  <SelectItem value="llm">LLM</SelectItem>
                </SelectContent>
              </Select>
              {step.routing === "llm" && (
                <Textarea
                  value={step.routing_prompt ?? ""}
                  onChange={(e) =>
                    onUpdate({
                      routing_prompt: e.target.value || undefined,
                    })
                  }
                  placeholder="LLM routing prompt — describe how the LLM should decide the next step..."
                  className="min-h-[60px] flex-1 text-xs"
                />
              )}
            </div>
          </div>

          {/* Step ID (read-only info) */}
          <div className="flex items-center justify-between text-xs text-muted-foreground/60">
            <span>ID: {step.id}</span>
            <span>
              Step {index + 1} of {totalSteps}
            </span>
          </div>
        </div>

        {/* Remove */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 size-8 text-muted-foreground hover:text-destructive"
          onClick={onRemove}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ── Version Comparison ───────────────────────────────────────

function VersionCompare({
  current,
  versions,
  onSelect,
}: {
  current: ProcessTemplate;
  versions: ProcessTemplate[];
  onSelect: (id: string) => void;
}) {
  const [compareId, setCompareId] = useState<string | null>(null);
  const compareTemplate = versions.find((v) => v.id === compareId);

  const currentSteps = stepsFromJson(current.steps);
  const compareSteps = compareTemplate ? stepsFromJson(compareTemplate.steps) : [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Version History</CardTitle>
        <CardDescription>
          Compare and navigate between versions
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1">
          {versions.map((v) => (
            <div
              key={v.id}
              className={`flex items-center justify-between rounded px-2 py-1.5 text-sm ${
                v.id === current.id
                  ? "bg-primary/10 text-primary"
                  : "hover:bg-muted cursor-pointer"
              }`}
              onClick={() => {
                if (v.id !== current.id) onSelect(v.id);
              }}
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs">v{v.version ?? 1}</span>
                {v.is_sop && (
                  <Badge variant="default" className="text-[10px] px-1 py-0">
                    SOP
                  </Badge>
                )}
                {v.id === current.id && (
                  <Badge variant="outline" className="text-[10px] px-1 py-0">
                    Current
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {formatDateTime(v.updated_at)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCompareId(compareId === v.id ? null : v.id);
                  }}
                >
                  {compareId === v.id ? "Hide" : "Compare"}
                </Button>
              </div>
            </div>
          ))}
        </div>

        {/* Comparison view */}
        {compareTemplate && (
          <div className="rounded border p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">
                Comparing v{current.version ?? 1} vs v
                {compareTemplate.version ?? 1}
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="size-6"
                onClick={() => setCompareId(null)}
              >
                <X className="size-3" />
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div>
                <p className="font-medium mb-1">
                  v{current.version ?? 1} — {currentSteps.length} steps
                </p>
                {currentSteps.map((s, i) => (
                  <div key={s.id} className="text-muted-foreground">
                    {i + 1}. {s.name}{" "}
                    {s.routing === "llm" && (
                      <span className="text-primary">(LLM)</span>
                    )}
                  </div>
                ))}
              </div>
              <div>
                <p className="font-medium mb-1">
                  v{compareTemplate.version ?? 1} — {compareSteps.length} steps
                </p>
                {compareSteps.map((s, i) => (
                  <div key={s.id} className="text-muted-foreground">
                    {i + 1}. {s.name}{" "}
                    {s.routing === "llm" && (
                      <span className="text-primary">(LLM)</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Main Editor Component ────────────────────────────────────

export function ProcessTemplateEditorClient({
  template: initialTemplate,
  entityTemplates,
  versions: initialVersions,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  template: ProcessTemplate;
  entityTemplates: EntityTemplate[];
  versions: ProcessTemplate[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();

  // Form state
  const [name, setName] = useState(initialTemplate.name);
  const [description, setDescription] = useState(
    initialTemplate.description ?? ""
  );
  const [purpose, setPurpose] = useState(initialTemplate.purpose ?? "");
  const [steps, setSteps] = useState<StepDef[]>(
    stepsFromJson(initialTemplate.steps)
  );
  const [feedbackLoops, setFeedbackLoops] = useState<string[]>(() => {
    const fl = initialTemplate.feedback_loops;
    return Array.isArray(fl) ? (fl as string[]) : [];
  });
  const [isSop, setIsSop] = useState(initialTemplate.is_sop ?? false);
  const [sopConfidence, setSopConfidence] = useState(
    initialTemplate.sop_confidence ?? 0.8
  );

  // UI state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [forking, setForking] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [versions, setVersions] = useState(initialVersions);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Track if form is dirty
  const isDirty = useMemo(() => {
    const origSteps = stepsFromJson(initialTemplate.steps);
    return (
      name !== initialTemplate.name ||
      description !== (initialTemplate.description ?? "") ||
      purpose !== (initialTemplate.purpose ?? "") ||
      JSON.stringify(steps) !== JSON.stringify(origSteps) ||
      isSop !== (initialTemplate.is_sop ?? false)
    );
  }, [name, description, purpose, steps, isSop, initialTemplate]);

  // Rebuild "next" pointers whenever steps array changes
  const stepsWithNext = useMemo(() => {
    return steps.map((s, i) => ({
      ...s,
      next: i < steps.length - 1 ? steps[i + 1].id : null,
    }));
  }, [steps]);

  // Entity template lookup
  const entityTemplateMap = useMemo(() => {
    const map = new Map<string, EntityTemplate>();
    for (const et of entityTemplates) map.set(et.id, et);
    return map;
  }, [entityTemplates]);

  // Real-time subscription for versions
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel(`pt-editor-${initialTemplate.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "process_templates",
          filter: `company_id=eq.${companyId}`,
        },
        async () => {
          const data = await fetchProcessTemplateDetail(initialTemplate.id);
          if (data) setVersions(data.versions);
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, companyId, initialTemplate.id]);

  // ── Step Operations ────────────────────────────────────────

  function addStep() {
    const newStep: StepDef = {
      id: generateStepId(),
      name: `Step ${steps.length + 1}`,
      next: null,
      routing: "static",
    };
    setSteps([...steps, newStep]);
  }

  function updateStep(index: number, updates: Partial<StepDef>) {
    setSteps((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...updates };
      return next;
    });
  }

  function removeStep(index: number) {
    setSteps((prev) => {
      const next = [...prev];
      next.splice(index, 1);
      return next;
    });
  }

  function moveStep(from: number, to: number) {
    if (to < 0 || to >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const [removed] = next.splice(from, 1);
      next.splice(to, 0, removed);
      return next;
    });
  }

  // ── Drag & Drop ────────────────────────────────────────────

  function handleDragStart(index: number) {
    setDragIndex(index);
  }

  function handleDragOver(e: React.DragEvent, index: number) {
    e.preventDefault();
    setDragOverIndex(index);
  }

  function handleDrop(index: number) {
    if (dragIndex !== null && dragIndex !== index) {
      moveStep(dragIndex, index);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  }

  function handleDragEnd() {
    setDragIndex(null);
    setDragOverIndex(null);
  }

  // ── Save ───────────────────────────────────────────────────

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    const result = await updateProcessTemplate(initialTemplate.id, {
      name,
      description: description || null,
      purpose: purpose || null,
      steps: stepsWithNext as unknown as import("@/lib/database.types").Json,
      feedback_loops: feedbackLoops as unknown as import("@/lib/database.types").Json,
      is_sop: isSop,
      sop_confidence: isSop ? sopConfidence : null,
    });

    if (!result.success) {
      setSaveError(result.error ?? "Save failed");
    } else {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    }

    setSaving(false);
  }

  // ── Fork ───────────────────────────────────────────────────

  async function handleFork() {
    setForking(true);
    const result = await forkProcessTemplate(initialTemplate.id);
    if (result.success && result.newId) {
      router.push(`/process-templates/${result.newId}`);
    } else {
      setSaveError(result.error ?? "Fork failed");
    }
    setForking(false);
  }

  // ── Promote to SOP ────────────────────────────────────────

  async function handlePromote() {
    setPromoting(true);
    const result = await promoteToSop(initialTemplate.id, sopConfidence);
    if (result.success) {
      setIsSop(true);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } else {
      setSaveError(result.error ?? "Promote failed");
    }
    setPromoting(false);
  }

  // ── Navigate to version ───────────────────────────────────

  function navigateToVersion(id: string) {
    router.push(`/process-templates/${id}`);
  }

  return (
    <div className="space-y-6" onDragEnd={handleDragEnd}>
      {/* Back link + Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="mb-2 -ml-2"
          onClick={() => router.push("/process-templates")}
        >
          <ArrowLeft className="size-4 mr-1" />
          Process Templates
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">{initialTemplate.name}</h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="font-mono">{initialTemplate.slug}</span>
              <span>&middot;</span>
              <span>v{initialTemplate.version ?? 1}</span>
              {initialTemplate.parent_id && (
                <>
                  <span>&middot;</span>
                  <span>Forked</span>
                </>
              )}
              <span>&middot;</span>
              <span>Updated {formatDateTime(initialTemplate.updated_at)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {initialTemplate.is_sop ? (
              <Badge variant="default">SOP</Badge>
            ) : (
              <Badge variant="outline">Draft</Badge>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={handleFork}
              disabled={forking}
            >
              {forking ? (
                <Loader2 className="size-4 mr-1 animate-spin" />
              ) : (
                <GitBranch className="size-4 mr-1" />
              )}
              Fork
            </Button>

            {!initialTemplate.is_sop && (
              <Button
                variant="outline"
                size="sm"
                onClick={handlePromote}
                disabled={promoting}
              >
                {promoting ? (
                  <Loader2 className="size-4 mr-1 animate-spin" />
                ) : (
                  <Shield className="size-4 mr-1" />
                )}
                Promote to SOP
              </Button>
            )}

            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving || !isDirty}
            >
              {saving ? (
                <Loader2 className="size-4 mr-1 animate-spin" />
              ) : saveSuccess ? (
                <Check className="size-4 mr-1" />
              ) : (
                <Save className="size-4 mr-1" />
              )}
              {saveSuccess ? "Saved" : "Save"}
            </Button>
          </div>
        </div>

        {saveError && (
          <p className="text-sm text-destructive mt-2">{saveError}</p>
        )}
      </div>

      <Separator />

      {/* Main content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Editor (2/3) */}
        <div className="space-y-6 lg:col-span-2">
          {/* Basic Info */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Template name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description of this workflow..."
                  className="min-h-[60px]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="purpose">Purpose</Label>
                <Textarea
                  id="purpose"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="What business goal does this process serve?"
                  className="min-h-[60px]"
                />
              </div>
            </CardContent>
          </Card>

          {/* Steps Editor */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm">Steps</CardTitle>
                  <CardDescription>
                    Drag to reorder. Each step references an entity template and
                    has routing logic.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addStep}
                >
                  <Plus className="size-3.5 mr-1" />
                  Add Step
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {stepsWithNext.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-muted-foreground mb-3">
                    No steps defined yet.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addStep}
                  >
                    <Plus className="size-3.5 mr-1" />
                    Add First Step
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {stepsWithNext.map((step, i) => (
                    <StepCard
                      key={step.id}
                      step={step}
                      index={i}
                      totalSteps={stepsWithNext.length}
                      entityTemplates={entityTemplates}
                      onUpdate={(updates) => updateStep(i, updates)}
                      onRemove={() => removeStep(i)}
                      onMoveUp={() => moveStep(i, i - 1)}
                      onMoveDown={() => moveStep(i, i + 1)}
                      onDragStart={() => handleDragStart(i)}
                      onDragOver={(e) => handleDragOver(e, i)}
                      onDrop={() => handleDrop(i)}
                      isDragTarget={dragOverIndex === i && dragIndex !== i}
                    />
                  ))}
                </div>
              )}

              {/* Step flow visualization */}
              {stepsWithNext.length > 1 && (
                <div className="mt-4 pt-4 border-t">
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    Flow
                  </p>
                  <div className="flex flex-wrap items-center gap-1 text-xs">
                    {stepsWithNext.map((step, i) => (
                      <span key={step.id} className="flex items-center gap-1">
                        <span
                          className={`rounded px-1.5 py-0.5 ${
                            step.routing === "llm"
                              ? "bg-primary/10 text-primary"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {step.name}
                        </span>
                        {i < stepsWithNext.length - 1 && (
                          <span className="text-muted-foreground/40">&rarr;</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Feedback Loops */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm">Feedback Loops</CardTitle>
                  <CardDescription>
                    Loop template slugs attached to this process
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFeedbackLoops([...feedbackLoops, ""])}
                >
                  <Plus className="size-3.5 mr-1" />
                  Add
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {feedbackLoops.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No feedback loops attached.
                </p>
              ) : (
                <div className="space-y-2">
                  {feedbackLoops.map((loop, i) => (
                    <div key={i} className="flex gap-2">
                      <Input
                        value={loop}
                        onChange={(e) => {
                          const next = [...feedbackLoops];
                          next[i] = e.target.value;
                          setFeedbackLoops(next);
                        }}
                        placeholder="feedback_loop_slug"
                        className="font-mono text-sm"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 size-8 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          const next = [...feedbackLoops];
                          next.splice(i, 1);
                          setFeedbackLoops(next);
                        }}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right sidebar (1/3) */}
        <div className="space-y-6">
          {/* SOP Config */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">SOP Status</CardTitle>
              <CardDescription>
                Standard Operating Procedure configuration
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="is_sop"
                  checked={isSop}
                  onChange={(e) => setIsSop(e.target.checked)}
                  className="size-4 rounded border-input accent-primary"
                />
                <Label htmlFor="is_sop">Is SOP</Label>
              </div>
              {isSop && (
                <div className="space-y-2">
                  <Label htmlFor="sop_confidence" className="text-xs">
                    Confidence Threshold
                  </Label>
                  <Input
                    id="sop_confidence"
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={sopConfidence}
                    onChange={(e) =>
                      setSopConfidence(parseFloat(e.target.value) || 0)
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Promotion threshold (0-1). Default: 0.8
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* I/O Schema Compatibility */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">
                Step Schema Overview
              </CardTitle>
              <CardDescription>
                Entity template schemas per step
              </CardDescription>
            </CardHeader>
            <CardContent>
              {stepsWithNext.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Add steps to see schema overview.
                </p>
              ) : (
                <div className="space-y-2">
                  {stepsWithNext.map((step) => {
                    const et = step.entity_template
                      ? entityTemplateMap.get(step.entity_template)
                      : null;
                    const hasInput = et?.input_schema != null;
                    const hasOutput = et?.output_schema != null;

                    return (
                      <div
                        key={step.id}
                        className="rounded border p-2 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{step.name}</span>
                          {et ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1 py-0"
                            >
                              {et.name}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground/60">
                              No template
                            </span>
                          )}
                        </div>
                        {et && (
                          <div className="flex gap-2 text-muted-foreground">
                            <span
                              className={
                                hasInput ? "text-green-500" : "text-muted-foreground/40"
                              }
                            >
                              {hasInput ? "Input schema" : "No input"}
                            </span>
                            <span>&middot;</span>
                            <span
                              className={
                                hasOutput ? "text-green-500" : "text-muted-foreground/40"
                              }
                            >
                              {hasOutput ? "Output schema" : "No output"}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Version History */}
          <VersionCompare
            current={initialTemplate}
            versions={versions}
            onSelect={navigateToVersion}
          />
        </div>
      </div>
    </div>
  );
}
