"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";

interface SchemaProperty {
  type?: string;
  enum?: string[];
  items?: SchemaProperty;
  properties?: Record<string, SchemaProperty>;
  required?: string[];
  description?: string;
}

interface SchemaFormFieldProps {
  name: string;
  schema: SchemaProperty;
  value: unknown;
  onChange: (value: unknown) => void;
  required?: boolean;
}

function labelFromKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Renders a form field based on a JSON Schema property definition.
 * Maps primitive types to appropriate HTML inputs.
 */
export function SchemaFormField({
  name,
  schema,
  value,
  onChange,
  required,
}: SchemaFormFieldProps) {
  const label = labelFromKey(name);
  const type = schema.type ?? "string";

  // Enum → select dropdown
  if (schema.enum && schema.enum.length > 0) {
    return (
      <div className="space-y-2">
        <Label htmlFor={name}>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <Select
          value={(value as string) ?? ""}
          onValueChange={(v) => onChange(v === "__none__" ? undefined : v)}
        >
          <SelectTrigger id={name}>
            <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">None</SelectItem>
            {schema.enum.map((opt) => (
              <SelectItem key={opt} value={opt}>
                {opt.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  // Boolean → checkbox
  if (type === "boolean") {
    return (
      <div className="flex items-center gap-3 py-2">
        <input
          type="checkbox"
          id={name}
          checked={!!value}
          onChange={(e) => onChange(e.target.checked)}
          className="size-4 rounded border-input accent-primary"
        />
        <Label htmlFor={name}>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
      </div>
    );
  }

  // Number
  if (type === "number") {
    return (
      <div className="space-y-2">
        <Label htmlFor={name}>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <Input
          id={name}
          type="number"
          step="any"
          value={value !== undefined && value !== null ? String(value) : ""}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v === "" ? undefined : parseFloat(v));
          }}
          placeholder={schema.description ?? `Enter ${label.toLowerCase()}`}
        />
      </div>
    );
  }

  // Date
  if (type === "date") {
    return (
      <div className="space-y-2">
        <Label htmlFor={name}>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <Input
          id={name}
          type="date"
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value || undefined)}
        />
      </div>
    );
  }

  // URL
  if (type === "url") {
    return (
      <div className="space-y-2">
        <Label htmlFor={name}>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <Input
          id={name}
          type="url"
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value || undefined)}
          placeholder="https://..."
        />
      </div>
    );
  }

  // File types (image, video, audio, file)
  if (type === "image" || type === "video" || type === "audio" || type === "file") {
    return (
      <div className="space-y-2">
        <Label htmlFor={name}>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <Input
          id={name}
          type="file"
          accept={
            type === "image"
              ? "image/*"
              : type === "video"
                ? "video/*"
                : type === "audio"
                  ? "audio/*"
                  : undefined
          }
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              // Store the file name as the value for now; actual upload happens on submit
              onChange(file.name);
            }
          }}
        />
        <p className="text-xs text-muted-foreground">
          File will be uploaded on save.
        </p>
      </div>
    );
  }

  // Array
  if (type === "array") {
    return (
      <ArrayField
        name={name}
        label={label}
        schema={schema}
        value={value}
        onChange={onChange}
        required={required}
      />
    );
  }

  // Object → nested expandable section
  if (type === "object" && schema.properties) {
    return (
      <ObjectField
        name={name}
        label={label}
        schema={schema}
        value={value}
        onChange={onChange}
        required={required}
      />
    );
  }

  // Default: string → textarea for long fields, input for short
  const isLongText = name.includes("description") || name.includes("content") ||
    name.includes("instructions") || name.includes("rationale") ||
    name.includes("evidence") || name.includes("reasoning") ||
    name.includes("notes") || name.includes("bio") ||
    name.includes("goals") || name.includes("summary") ||
    name.includes("hypothesis") || name.includes("criteria") ||
    name.includes("message");

  if (isLongText) {
    return (
      <div className="space-y-2">
        <Label htmlFor={name}>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <Textarea
          id={name}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value || undefined)}
          placeholder={schema.description ?? `Enter ${label.toLowerCase()}`}
          className="min-h-[80px]"
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ml-1">*</span>}
      </Label>
      <Input
        id={name}
        type="text"
        value={(value as string) ?? ""}
        onChange={(e) => onChange(e.target.value || undefined)}
        placeholder={schema.description ?? `Enter ${label.toLowerCase()}`}
      />
    </div>
  );
}

// ── Array Field ────────────────────────────────────────────────

function ArrayField({
  name,
  label,
  schema,
  value,
  onChange,
  required,
}: {
  name: string;
  label: string;
  schema: SchemaProperty;
  value: unknown;
  onChange: (value: unknown) => void;
  required?: boolean;
}) {
  const items = Array.isArray(value) ? value : [];
  const itemSchema = schema.items ?? { type: "string" };
  const isObjectItems = itemSchema.type === "object" && itemSchema.properties;

  function addItem() {
    if (isObjectItems) {
      onChange([...items, {}]);
    } else {
      onChange([...items, ""]);
    }
  }

  function removeItem(index: number) {
    const next = [...items];
    next.splice(index, 1);
    onChange(next.length > 0 ? next : undefined);
  }

  function updateItem(index: number, val: unknown) {
    const next = [...items];
    next[index] = val;
    onChange(next);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>
          {label}
          {required && <span className="text-destructive ml-1">*</span>}
        </Label>
        <Button type="button" variant="outline" size="sm" onClick={addItem}>
          <Plus className="size-3 mr-1" />
          Add
        </Button>
      </div>
      {items.length > 0 && (
        <div className="space-y-2 pl-3 border-l-2 border-muted">
          {items.map((item, i) => (
            <div key={i} className="flex gap-2 items-start">
              <div className="flex-1">
                {isObjectItems ? (
                  <ObjectFieldInline
                    name={`${name}[${i}]`}
                    schema={itemSchema}
                    value={item}
                    onChange={(v) => updateItem(i, v)}
                  />
                ) : (
                  <Input
                    value={typeof item === "string" ? item : String(item ?? "")}
                    onChange={(e) => updateItem(i, e.target.value || undefined)}
                    placeholder={`Item ${i + 1}`}
                  />
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 size-8 text-muted-foreground hover:text-destructive"
                onClick={() => removeItem(i)}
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

// ── Object Field (expandable) ──────────────────────────────────

function ObjectField({
  name,
  label,
  schema,
  value,
  onChange,
  required,
}: {
  name: string;
  label: string;
  schema: SchemaProperty;
  value: unknown;
  onChange: (value: unknown) => void;
  required?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const obj = (typeof value === "object" && value !== null && !Array.isArray(value))
    ? (value as Record<string, unknown>)
    : {};
  const properties = schema.properties ?? {};
  const requiredFields = schema.required ?? [];

  function updateField(key: string, val: unknown) {
    const next = { ...obj };
    if (val === undefined || val === null || val === "") {
      delete next[key];
    } else {
      next[key] = val;
    }
    onChange(Object.keys(next).length > 0 ? next : undefined);
  }

  return (
    <div className="space-y-2">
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
        {label}
        {required && <span className="text-destructive ml-1">*</span>}
      </button>
      {expanded && (
        <div className="space-y-3 pl-4 border-l-2 border-muted">
          {Object.entries(properties).map(([key, propSchema]) => (
            <SchemaFormField
              key={key}
              name={`${name}.${key}`}
              schema={propSchema}
              value={obj[key]}
              onChange={(v) => updateField(key, v)}
              required={requiredFields.includes(key)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Object Field Inline (for array items) ──────────────────────

function ObjectFieldInline({
  name,
  schema,
  value,
  onChange,
}: {
  name: string;
  schema: SchemaProperty;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const obj = (typeof value === "object" && value !== null && !Array.isArray(value))
    ? (value as Record<string, unknown>)
    : {};
  const properties = schema.properties ?? {};
  const requiredFields = schema.required ?? [];

  function updateField(key: string, val: unknown) {
    const next = { ...obj };
    if (val === undefined || val === null || val === "") {
      delete next[key];
    } else {
      next[key] = val;
    }
    onChange(Object.keys(next).length > 0 ? next : undefined);
  }

  return (
    <div className="space-y-2 rounded border p-3">
      {Object.entries(properties).map(([key, propSchema]) => (
        <SchemaFormField
          key={key}
          name={`${name}.${key}`}
          schema={propSchema}
          value={obj[key]}
          onChange={(v) => updateField(key, v)}
          required={requiredFields.includes(key)}
        />
      ))}
    </div>
  );
}
