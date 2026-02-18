"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Plus,
  Save,
  Trash2,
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
import { SchemaFormField } from "@/components/schema-form-field";
import type { EntityTemplate } from "./actions";
import {
  fetchEntityTemplateDetail,
  updateEntityTemplate,
} from "./actions";

// ── Types ──────────────────────────────────────────────────────

interface SchemaProperty {
  type?: string;
  description?: string;
  enum?: string[];
  items?: SchemaProperty;
  properties?: Record<string, SchemaProperty>;
  required?: string[];
}

interface SchemaObject {
  type: "object";
  properties: Record<string, SchemaProperty>;
  required: string[];
}

interface LifecycleState {
  name: string;
  is_executing: boolean;
  is_terminal?: boolean;
}

interface PropertyDef {
  key: string;
  type: string;
  description: string;
  required: boolean;
  enumValues: string[];
  // For array items
  itemsType: string;
  // For nested object
  nestedProperties: PropertyDef[];
  nestedRequired: string[];
}

// ── Constants ──────────────────────────────────────────────────

const PRIMITIVE_TYPES = [
  "string",
  "number",
  "boolean",
  "date",
  "url",
  "image",
  "video",
  "audio",
  "file",
];

const ALL_TYPES = [...PRIMITIVE_TYPES, "object", "array"];

// ── Helpers ────────────────────────────────────────────────────

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function schemaToProperties(schema: unknown): PropertyDef[] {
  if (!schema || typeof schema !== "object") return [];
  const s = schema as SchemaObject;
  if (s.type !== "object" || !s.properties) return [];
  const required = s.required || [];

  return Object.entries(s.properties).map(([key, prop]) => ({
    key,
    type: prop.type ?? "string",
    description: prop.description ?? "",
    required: required.includes(key),
    enumValues: prop.enum ?? [],
    itemsType: prop.items?.type ?? "string",
    nestedProperties: prop.type === "object" && prop.properties
      ? Object.entries(prop.properties).map(([nk, np]) => ({
          key: nk,
          type: np.type ?? "string",
          description: np.description ?? "",
          required: (prop.required ?? []).includes(nk),
          enumValues: np.enum ?? [],
          itemsType: np.items?.type ?? "string",
          nestedProperties: [],
          nestedRequired: [],
        }))
      : [],
    nestedRequired: prop.type === "object" ? (prop.required ?? []) : [],
  }));
}

function propertiesToSchema(props: PropertyDef[]): SchemaObject {
  const properties: Record<string, SchemaProperty> = {};
  const required: string[] = [];

  for (const p of props) {
    const prop: SchemaProperty = { type: p.type };
    if (p.description) prop.description = p.description;
    if (p.enumValues.length > 0) prop.enum = p.enumValues;
    if (p.type === "array") {
      prop.items = { type: p.itemsType };
    }
    if (p.type === "object" && p.nestedProperties.length > 0) {
      const nested = propertiesToSchema(p.nestedProperties);
      prop.properties = nested.properties;
      if (nested.required.length > 0) prop.required = nested.required;
    }
    properties[p.key] = prop;
    if (p.required) required.push(p.key);
  }

  return { type: "object", properties, required };
}

function parseLifecycleStates(json: unknown): LifecycleState[] {
  if (!Array.isArray(json)) return [];
  return json as LifecycleState[];
}

function makeEmptyProperty(): PropertyDef {
  return {
    key: "",
    type: "string",
    description: "",
    required: false,
    enumValues: [],
    itemsType: "string",
    nestedProperties: [],
    nestedRequired: [],
  };
}

// ── Schema Builder Component ───────────────────────────────────

function SchemaBuilder({
  title,
  description,
  properties,
  onChange,
}: {
  title: string;
  description: string;
  properties: PropertyDef[];
  onChange: (props: PropertyDef[]) => void;
}) {
  function addProperty() {
    onChange([...properties, makeEmptyProperty()]);
  }

  function updateProperty(index: number, updates: Partial<PropertyDef>) {
    const next = [...properties];
    next[index] = { ...next[index], ...updates };
    onChange(next);
  }

  function removeProperty(index: number) {
    const next = [...properties];
    next.splice(index, 1);
    onChange(next);
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addProperty}
          >
            <Plus className="size-3.5 mr-1" />
            Add Field
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {properties.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-sm text-muted-foreground mb-3">
              No fields defined yet.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addProperty}
            >
              <Plus className="size-3.5 mr-1" />
              Add First Field
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {properties.map((prop, i) => (
              <PropertyEditor
                key={i}
                property={prop}
                onUpdate={(updates) => updateProperty(i, updates)}
                onRemove={() => removeProperty(i)}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Property Editor Row ────────────────────────────────────────

function PropertyEditor({
  property,
  onUpdate,
  onRemove,
}: {
  property: PropertyDef;
  onUpdate: (updates: Partial<PropertyDef>) => void;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const showExpander =
    property.type === "object" ||
    property.type === "array" ||
    property.enumValues.length > 0;

  return (
    <div className="rounded-lg border p-3 space-y-3">
      {/* Main row */}
      <div className="flex items-start gap-2">
        {/* Expand toggle */}
        <button
          type="button"
          className="mt-2 shrink-0 text-muted-foreground/60 hover:text-foreground"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? (
            <ChevronDown className="size-4" />
          ) : (
            <ChevronRight className="size-4" />
          )}
        </button>

        {/* Field name */}
        <div className="flex-1 min-w-0">
          <Input
            value={property.key}
            onChange={(e) => onUpdate({ key: e.target.value })}
            placeholder="field_name"
            className="font-mono text-sm"
          />
        </div>

        {/* Type dropdown */}
        <div className="w-[130px] shrink-0">
          <Select
            value={property.type}
            onValueChange={(v) => {
              const updates: Partial<PropertyDef> = { type: v };
              if (v === "object" && property.nestedProperties.length === 0) {
                updates.nestedProperties = [];
              }
              if (v !== "array") {
                updates.itemsType = "string";
              }
              if (v !== "string") {
                updates.enumValues = [];
              }
              onUpdate(updates);
            }}
          >
            <SelectTrigger className="text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ALL_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Required checkbox */}
        <div className="flex items-center gap-1 shrink-0 mt-2">
          <input
            type="checkbox"
            checked={property.required}
            onChange={(e) => onUpdate({ required: e.target.checked })}
            className="size-3.5 rounded border-input accent-primary"
            title="Required"
          />
          <span className="text-xs text-muted-foreground">Req</span>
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

      {/* Expanded details */}
      {expanded && (
        <div className="pl-8 space-y-3">
          {/* Description */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Description</Label>
            <Input
              value={property.description}
              onChange={(e) => onUpdate({ description: e.target.value })}
              placeholder="Field description..."
              className="text-sm"
            />
          </div>

          {/* Enum values (for string type) */}
          {(property.type === "string" || property.enumValues.length > 0) && (
            <EnumEditor
              values={property.enumValues}
              onChange={(enumValues) => onUpdate({ enumValues })}
            />
          )}

          {/* Array items type */}
          {property.type === "array" && (
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                Items Type
              </Label>
              <Select
                value={property.itemsType}
                onValueChange={(v) => onUpdate({ itemsType: v })}
              >
                <SelectTrigger className="text-sm w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIMITIVE_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Nested object properties */}
          {property.type === "object" && (
            <NestedPropertiesEditor
              properties={property.nestedProperties}
              onChange={(nestedProperties) => onUpdate({ nestedProperties })}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ── Enum Editor ────────────────────────────────────────────────

function EnumEditor({
  values,
  onChange,
}: {
  values: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <Label className="text-xs text-muted-foreground">
          Enum Values (optional)
        </Label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs"
          onClick={() => onChange([...values, ""])}
        >
          <Plus className="size-3 mr-1" />
          Add
        </Button>
      </div>
      {values.length > 0 && (
        <div className="space-y-1">
          {values.map((v, i) => (
            <div key={i} className="flex gap-1">
              <Input
                value={v}
                onChange={(e) => {
                  const next = [...values];
                  next[i] = e.target.value;
                  onChange(next);
                }}
                placeholder={`Value ${i + 1}`}
                className="text-sm h-7"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 size-7 text-muted-foreground hover:text-destructive"
                onClick={() => {
                  const next = [...values];
                  next.splice(i, 1);
                  onChange(next);
                }}
              >
                <Trash2 className="size-3" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Nested Properties Editor (one level deep) ──────────────────

function NestedPropertiesEditor({
  properties,
  onChange,
}: {
  properties: PropertyDef[];
  onChange: (props: PropertyDef[]) => void;
}) {
  function addProperty() {
    onChange([...properties, makeEmptyProperty()]);
  }

  function updateProperty(index: number, updates: Partial<PropertyDef>) {
    const next = [...properties];
    next[index] = { ...next[index], ...updates };
    onChange(next);
  }

  function removeProperty(index: number) {
    const next = [...properties];
    next.splice(index, 1);
    onChange(next);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs text-muted-foreground">
          Nested Properties
        </Label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs"
          onClick={addProperty}
        >
          <Plus className="size-3 mr-1" />
          Add
        </Button>
      </div>
      {properties.length > 0 && (
        <div className="space-y-2 pl-3 border-l-2 border-muted">
          {properties.map((prop, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                value={prop.key}
                onChange={(e) => updateProperty(i, { key: e.target.value })}
                placeholder="field_name"
                className="font-mono text-xs h-7 flex-1"
              />
              <Select
                value={prop.type}
                onValueChange={(v) => updateProperty(i, { type: v })}
              >
                <SelectTrigger className="text-xs w-[110px] h-7">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIMITIVE_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <input
                type="checkbox"
                checked={prop.required}
                onChange={(e) =>
                  updateProperty(i, { required: e.target.checked })
                }
                className="size-3 rounded border-input accent-primary"
                title="Required"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 size-6 text-muted-foreground hover:text-destructive"
                onClick={() => removeProperty(i)}
              >
                <Trash2 className="size-3" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Lifecycle State Editor ─────────────────────────────────────

function LifecycleEditor({
  states,
  onChange,
}: {
  states: LifecycleState[];
  onChange: (states: LifecycleState[]) => void;
}) {
  function addState() {
    onChange([...states, { name: "", is_executing: false }]);
  }

  function updateState(index: number, updates: Partial<LifecycleState>) {
    const next = [...states];
    next[index] = { ...next[index], ...updates };
    onChange(next);
  }

  function removeState(index: number) {
    const next = [...states];
    next.splice(index, 1);
    onChange(next);
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm">Lifecycle States</CardTitle>
            <CardDescription>
              Define the status values entities of this type can have
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addState}
          >
            <Plus className="size-3.5 mr-1" />
            Add State
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {states.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-sm text-muted-foreground mb-3">
              No lifecycle states defined.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addState}
            >
              <Plus className="size-3.5 mr-1" />
              Add First State
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Header */}
            <div className="grid grid-cols-[1fr,80px,80px,32px] gap-2 px-1 text-xs text-muted-foreground">
              <span>Name</span>
              <span className="text-center">Executing</span>
              <span className="text-center">Terminal</span>
              <span />
            </div>
            {states.map((state, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr,80px,80px,32px] gap-2 items-center"
              >
                <Input
                  value={state.name}
                  onChange={(e) => updateState(i, { name: e.target.value })}
                  placeholder="state_name"
                  className="font-mono text-sm"
                />
                <div className="flex justify-center">
                  <input
                    type="checkbox"
                    checked={state.is_executing}
                    onChange={(e) =>
                      updateState(i, { is_executing: e.target.checked })
                    }
                    className="size-4 rounded border-input accent-primary"
                  />
                </div>
                <div className="flex justify-center">
                  <input
                    type="checkbox"
                    checked={state.is_terminal ?? false}
                    onChange={(e) =>
                      updateState(i, { is_terminal: e.target.checked })
                    }
                    className="size-4 rounded border-input accent-primary"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground hover:text-destructive"
                  onClick={() => removeState(i)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Form Preview ───────────────────────────────────────────────

function FormPreview({
  schema,
  title,
}: {
  schema: SchemaObject | null;
  title: string;
}) {
  const [previewData, setPreviewData] = useState<Record<string, unknown>>({});
  const [expanded, setExpanded] = useState(false);

  if (!schema || !schema.properties || Object.keys(schema.properties).length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <button
          type="button"
          className="flex items-center gap-1 text-sm font-medium hover:text-foreground transition-colors"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? (
            <ChevronDown className="size-4" />
          ) : (
            <ChevronRight className="size-4" />
          )}
          {title} Preview
        </button>
        <CardDescription>
          Live preview of how the form will render
        </CardDescription>
      </CardHeader>
      {expanded && (
        <CardContent>
          <div className="rounded border border-dashed p-4 space-y-4">
            {Object.entries(schema.properties).map(([key, propSchema]) => (
              <SchemaFormField
                key={key}
                name={key}
                schema={propSchema}
                value={previewData[key]}
                onChange={(v) =>
                  setPreviewData((prev) => ({ ...prev, [key]: v }))
                }
                required={(schema.required ?? []).includes(key)}
              />
            ))}
          </div>
        </CardContent>
      )}
    </Card>
  );
}

// ── Main Editor Component ──────────────────────────────────────

export function EntityTemplateEditorClient({
  template: initialTemplate,
  supabaseUrl,
  supabaseKey,
  companyId,
}: {
  template: EntityTemplate;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}) {
  const router = useRouter();

  // Basic info state
  const [name, setName] = useState(initialTemplate.name);
  const [description, setDescription] = useState(
    initialTemplate.description ?? ""
  );
  const [icon, setIcon] = useState(initialTemplate.icon ?? "");
  const [color, setColor] = useState(initialTemplate.color ?? "");
  const [requiresPrediction, setRequiresPrediction] = useState(
    initialTemplate.requires_prediction ?? false
  );
  const [hasGuardrails, setHasGuardrails] = useState(
    initialTemplate.has_guardrails ?? false
  );

  // Schema state
  const [attrProps, setAttrProps] = useState<PropertyDef[]>(
    schemaToProperties(initialTemplate.attribute_schema)
  );
  const [inputProps, setInputProps] = useState<PropertyDef[]>(
    schemaToProperties(initialTemplate.input_schema)
  );
  const [outputProps, setOutputProps] = useState<PropertyDef[]>(
    schemaToProperties(initialTemplate.output_schema)
  );

  // Lifecycle states
  const [lifecycleStates, setLifecycleStates] = useState<LifecycleState[]>(
    parseLifecycleStates(initialTemplate.lifecycle_states)
  );

  // UI state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Derived schemas for preview
  const attrSchema = useMemo(
    () => (attrProps.length > 0 ? propertiesToSchema(attrProps) : null),
    [attrProps]
  );
  const inputSchema = useMemo(
    () => (inputProps.length > 0 ? propertiesToSchema(inputProps) : null),
    [inputProps]
  );
  const outputSchema = useMemo(
    () => (outputProps.length > 0 ? propertiesToSchema(outputProps) : null),
    [outputProps]
  );

  // Track if form is dirty
  const isDirty = useMemo(() => {
    const origAttr = schemaToProperties(initialTemplate.attribute_schema);
    const origInput = schemaToProperties(initialTemplate.input_schema);
    const origOutput = schemaToProperties(initialTemplate.output_schema);
    const origStates = parseLifecycleStates(initialTemplate.lifecycle_states);

    return (
      name !== initialTemplate.name ||
      description !== (initialTemplate.description ?? "") ||
      icon !== (initialTemplate.icon ?? "") ||
      color !== (initialTemplate.color ?? "") ||
      requiresPrediction !== (initialTemplate.requires_prediction ?? false) ||
      hasGuardrails !== (initialTemplate.has_guardrails ?? false) ||
      JSON.stringify(attrProps) !== JSON.stringify(origAttr) ||
      JSON.stringify(inputProps) !== JSON.stringify(origInput) ||
      JSON.stringify(outputProps) !== JSON.stringify(origOutput) ||
      JSON.stringify(lifecycleStates) !== JSON.stringify(origStates)
    );
  }, [
    name,
    description,
    icon,
    color,
    requiresPrediction,
    hasGuardrails,
    attrProps,
    inputProps,
    outputProps,
    lifecycleStates,
    initialTemplate,
  ]);

  // Real-time subscription
  useEffect(() => {
    const client = createClient(supabaseUrl, supabaseKey);
    const channel = client
      .channel(`et-editor-${initialTemplate.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entity_templates",
          filter: `id=eq.${initialTemplate.id}`,
        },
        async () => {
          // Refresh on external changes (only if not dirty)
          if (!isDirty) {
            const data = await fetchEntityTemplateDetail(initialTemplate.id);
            if (data) {
              setName(data.template.name);
              setDescription(data.template.description ?? "");
              setIcon(data.template.icon ?? "");
              setColor(data.template.color ?? "");
              setRequiresPrediction(
                data.template.requires_prediction ?? false
              );
              setHasGuardrails(data.template.has_guardrails ?? false);
              setAttrProps(schemaToProperties(data.template.attribute_schema));
              setInputProps(schemaToProperties(data.template.input_schema));
              setOutputProps(schemaToProperties(data.template.output_schema));
              setLifecycleStates(
                parseLifecycleStates(data.template.lifecycle_states)
              );
            }
          }
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [supabaseUrl, supabaseKey, initialTemplate.id, isDirty]);

  // ── Save ──────────────────────────────────────────────────────

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    const attrSchemaJson = attrProps.length > 0
      ? propertiesToSchema(attrProps)
      : null;
    const inputSchemaJson = inputProps.length > 0
      ? propertiesToSchema(inputProps)
      : null;
    const outputSchemaJson = outputProps.length > 0
      ? propertiesToSchema(outputProps)
      : null;

    const result = await updateEntityTemplate(initialTemplate.id, {
      name,
      description: description || null,
      icon: icon || null,
      color: color || null,
      requires_prediction: requiresPrediction,
      has_guardrails: hasGuardrails,
      attribute_schema: attrSchemaJson as import("@/lib/database.types").Json,
      input_schema: inputSchemaJson as import("@/lib/database.types").Json,
      output_schema: outputSchemaJson as import("@/lib/database.types").Json,
      lifecycle_states: lifecycleStates as unknown as import("@/lib/database.types").Json,
    });

    if (!result.success) {
      setSaveError(result.error ?? "Save failed");
    } else {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    }

    setSaving(false);
  }

  return (
    <div className="space-y-6">
      {/* Back link + Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="mb-2 -ml-2"
          onClick={() => router.push("/entity-templates")}
        >
          <ArrowLeft className="size-4 mr-1" />
          Entity Templates
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">
              {icon && <span className="mr-2">{icon}</span>}
              {initialTemplate.name}
            </h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="font-mono">{initialTemplate.slug}</span>
              <span>&middot;</span>
              <span>Updated {formatDateTime(initialTemplate.updated_at)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {requiresPrediction && (
              <Badge variant="default">Prediction Required</Badge>
            )}
            {hasGuardrails && (
              <Badge variant="outline">Guardrails</Badge>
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
              <div className="grid gap-4 sm:grid-cols-2">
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
                  <Label htmlFor="slug">Slug</Label>
                  <Input
                    id="slug"
                    value={initialTemplate.slug}
                    disabled
                    className="font-mono text-muted-foreground"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what this entity type represents..."
                  className="min-h-[60px]"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="icon">Icon (emoji)</Label>
                  <Input
                    id="icon"
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    placeholder="e.g. 📋"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="color">Color</Label>
                  <Input
                    id="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="e.g. blue, #3b82f6"
                  />
                </div>
              </div>
              <div className="flex gap-6">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="requires_prediction"
                    checked={requiresPrediction}
                    onChange={(e) => setRequiresPrediction(e.target.checked)}
                    className="size-4 rounded border-input accent-primary"
                  />
                  <Label htmlFor="requires_prediction">
                    Requires Prediction
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="has_guardrails"
                    checked={hasGuardrails}
                    onChange={(e) => setHasGuardrails(e.target.checked)}
                    className="size-4 rounded border-input accent-primary"
                  />
                  <Label htmlFor="has_guardrails">Has Guardrails</Label>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Attribute Schema Builder */}
          <SchemaBuilder
            title="Attribute Schema"
            description="Define the data fields that entities of this type will have"
            properties={attrProps}
            onChange={setAttrProps}
          />

          {/* Input Schema Builder */}
          <SchemaBuilder
            title="Input Schema"
            description="Define the input data structure for creating entities"
            properties={inputProps}
            onChange={setInputProps}
          />

          {/* Output Schema Builder */}
          <SchemaBuilder
            title="Output Schema"
            description="Define the output data structure produced by entities"
            properties={outputProps}
            onChange={setOutputProps}
          />

          {/* Lifecycle States */}
          <LifecycleEditor
            states={lifecycleStates}
            onChange={setLifecycleStates}
          />
        </div>

        {/* Right sidebar (1/3) */}
        <div className="space-y-6">
          {/* Summary */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Attributes</span>
                <span className="tabular-nums">{attrProps.length} fields</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Input fields</span>
                <span className="tabular-nums">
                  {inputProps.length} fields
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Output fields</span>
                <span className="tabular-nums">
                  {outputProps.length} fields
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Lifecycle states</span>
                <span className="tabular-nums">
                  {lifecycleStates.length} states
                </span>
              </div>
              <Separator />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Prediction</span>
                <span>
                  {requiresPrediction ? (
                    <Badge variant="default" className="text-xs">
                      Required
                    </Badge>
                  ) : (
                    "No"
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Guardrails</span>
                <span>
                  {hasGuardrails ? (
                    <Badge variant="outline" className="text-xs">
                      Enabled
                    </Badge>
                  ) : (
                    "No"
                  )}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Form Previews */}
          <FormPreview schema={attrSchema} title="Attribute Form" />
          <FormPreview schema={inputSchema} title="Input Form" />
          <FormPreview schema={outputSchema} title="Output Form" />

          {/* Lifecycle Preview */}
          {lifecycleStates.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Lifecycle Flow</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  {lifecycleStates.map((state, i) => (
                    <Badge
                      key={i}
                      variant={
                        state.is_terminal
                          ? "default"
                          : state.is_executing
                            ? "secondary"
                            : "outline"
                      }
                      className="text-xs"
                    >
                      {state.name || "(unnamed)"}
                      {state.is_executing && " ⚡"}
                      {state.is_terminal && " ✓"}
                    </Badge>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Badge variant="outline" className="text-[10px] px-1 py-0">
                      outline
                    </Badge>
                    Normal
                  </span>
                  <span className="flex items-center gap-1">
                    <Badge
                      variant="secondary"
                      className="text-[10px] px-1 py-0"
                    >
                      secondary
                    </Badge>
                    Executing
                  </span>
                  <span className="flex items-center gap-1">
                    <Badge variant="default" className="text-[10px] px-1 py-0">
                      default
                    </Badge>
                    Terminal
                  </span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
