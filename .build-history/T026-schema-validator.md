# T026 — Create JSON Schema validator (src/lib/schema-validator.ts)

## Attempt 1
**Approach:** Use ajv for validation. Map custom primitive types (date, url, file, etc.) to JSON Schema types. validateSchemaTypes checks all leaf types are valid primitives.

**What was done:**
1. Created src/lib/schema-validator.ts with validateAttributes, validateInputOutput, validateSchemaTypes
2. Normalizes custom types (date, url, image, video, audio, file) to JSON Schema string for ajv
3. walkSchema recursively checks all leaf types are valid primitives (D020)
4. 8 tests passing: valid data, invalid enum, empty schema, custom types, nested, arrays, type validation

**Result:** Success
