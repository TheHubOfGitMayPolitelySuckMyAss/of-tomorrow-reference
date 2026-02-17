import Ajv, { ValidateFunction, ErrorObject } from "ajv";

const ajv = new Ajv({ allErrors: true, strict: false });

/** Allowed primitive types that all schemas must resolve to. */
const PRIMITIVE_TYPES = new Set([
  "string",
  "number",
  "boolean",
  "date",
  "url",
  "image",
  "video",
  "audio",
  "file",
]);

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validate data against a JSON Schema (attribute_schema, input_schema, or output_schema).
 * Maps custom primitive types (date, url, file, etc.) to JSON Schema string type for validation.
 */
export function validateAttributes(
  schema: Record<string, unknown>,
  data: unknown
): ValidationResult {
  if (!schema || Object.keys(schema).length === 0) {
    return { valid: true, errors: [] };
  }

  const normalizedSchema = normalizeSchema(schema);

  let validate: ValidateFunction;
  try {
    validate = ajv.compile(normalizedSchema);
  } catch (e) {
    return { valid: false, errors: [`Schema compilation error: ${e}`] };
  }

  const valid = validate(data);
  if (valid) return { valid: true, errors: [] };

  const errors = (validate.errors || []).map(formatError);
  return { valid: false, errors };
}

/** Alias for validateAttributes — works with input/output schemas too. */
export const validateInputOutput = validateAttributes;

/**
 * Check that all leaf types in a schema resolve to allowed primitives.
 * Returns list of paths with invalid types.
 */
export function validateSchemaTypes(
  schema: Record<string, unknown>
): string[] {
  const invalidPaths: string[] = [];
  walkSchema(schema, "", invalidPaths);
  return invalidPaths;
}

/**
 * Normalize a schema by converting custom types (date, url, file, etc.)
 * to standard JSON Schema types for ajv validation.
 */
function normalizeSchema(
  schema: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(schema)) {
    if (key === "type" && typeof value === "string") {
      if (PRIMITIVE_TYPES.has(value) && value !== "string" && value !== "number" && value !== "boolean") {
        // Map custom primitives to JSON Schema string type
        result["type"] = "string";
      } else {
        result[key] = value;
      }
    } else if (key === "properties" && typeof value === "object" && value !== null) {
      const props: Record<string, unknown> = {};
      for (const [propKey, propValue] of Object.entries(
        value as Record<string, unknown>
      )) {
        if (typeof propValue === "object" && propValue !== null) {
          props[propKey] = normalizeSchema(
            propValue as Record<string, unknown>
          );
        } else {
          props[propKey] = propValue;
        }
      }
      result[key] = props;
    } else if (key === "items" && typeof value === "object" && value !== null) {
      result[key] = normalizeSchema(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }

  return result;
}

function walkSchema(
  schema: Record<string, unknown>,
  path: string,
  invalidPaths: string[]
): void {
  const type = schema["type"] as string | undefined;

  if (type === "object") {
    const props = schema["properties"] as
      | Record<string, Record<string, unknown>>
      | undefined;
    if (props) {
      for (const [key, propSchema] of Object.entries(props)) {
        walkSchema(propSchema, path ? `${path}.${key}` : key, invalidPaths);
      }
    }
    return;
  }

  if (type === "array") {
    const items = schema["items"] as Record<string, unknown> | undefined;
    if (items) {
      walkSchema(items, `${path}[]`, invalidPaths);
    }
    return;
  }

  // Leaf node — check if type is a valid primitive
  if (type && !PRIMITIVE_TYPES.has(type)) {
    invalidPaths.push(`${path || "(root)"}: invalid type "${type}"`);
  }
}

function formatError(error: ErrorObject): string {
  const path = error.instancePath || "(root)";
  return `${path}: ${error.message}`;
}
