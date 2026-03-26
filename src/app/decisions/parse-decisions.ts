/** Parsed decision from markdown format. */
export interface ParsedDecision {
  short_id: string;
  prefix: string;
  statement: string;
  rationale: string;
  successCriteria: string;
  errors: string[];
}

/** Parse decisions.md markdown format into structured decision data. */
export function parseDecisionsMarkdown(markdown: string): ParsedDecision[] {
  const lines = markdown.split("\n");
  const decisions: ParsedDecision[] = [];
  let current: ParsedDecision | null = null;
  let currentField: "rationale" | "success_criteria" | null = null;
  let fieldLines: string[] = [];

  function flushField() {
    if (current && currentField && fieldLines.length > 0) {
      const text = fieldLines.join("\n").trim();
      if (currentField === "rationale") {
        current.rationale = text;
      } else if (currentField === "success_criteria") {
        current.successCriteria = text;
      }
    }
    currentField = null;
    fieldLines = [];
  }

  function finalizeCurrent() {
    flushField();
    if (current) {
      if (!current.rationale) {
        current.errors.push("Missing rationale");
      }
      decisions.push(current);
    }
  }

  for (const line of lines) {
    // Match decision heading with ID: ### D001 — Statement or ### PUB-D001 — Statement
    const headingMatch = line.match(/^###\s+((?:[A-Z]{2,5}-)?D\d+)\s+[—–-]\s+(.+)/);
    if (headingMatch) {
      finalizeCurrent();
      const shortId = headingMatch[1];
      const statement = headingMatch[2].trim();
      const errors: string[] = [];

      if (!/^(?:[A-Z]{2,5}-)?D\d+$/.test(shortId)) {
        errors.push(`Invalid short_id format: ${shortId}`);
      }
      if (!statement) {
        errors.push("Missing statement");
      }

      // Extract prefix (e.g. "PUB-" from "PUB-D001")
      const prefixMatch = shortId.match(/^([A-Z]{2,5}-)/);
      const prefix = prefixMatch ? prefixMatch[1] : "";

      current = {
        short_id: shortId,
        prefix,
        statement,
        rationale: "",
        successCriteria: "",
        errors,
      };
      currentField = null;
      fieldLines = [];
      continue;
    }

    // Match bare decision heading (no ID): ### Statement text
    const bareMatch = line.match(/^###\s+(.+)/);
    if (bareMatch) {
      finalizeCurrent();
      const text = bareMatch[1].trim();
      // Check this isn't an ID that didn't match the stricter regex
      if (/^(?:[A-Z]+-)?D\d+(\s|$)/.test(text)) {
        current = null;
        currentField = null;
        fieldLines = [];
        continue;
      }

      // Could be "### Statement — more text" or just "### Statement"
      const dashSplit = text.match(/^(.+?)\s+[—–-]\s+(.+)/);
      const statement = dashSplit ? `${dashSplit[1]} — ${dashSplit[2]}`.trim() : text;
      const errors: string[] = [];
      if (!statement) {
        errors.push("Missing statement");
      }

      current = {
        short_id: "",
        prefix: "",
        statement,
        rationale: "",
        successCriteria: "",
        errors,
      };
      currentField = null;
      fieldLines = [];
      continue;
    }

    if (!current) continue;

    // Match horizontal rule (section separator) — finalize and reset
    if (line.match(/^---/)) {
      finalizeCurrent();
      current = null;
      currentField = null;
      fieldLines = [];
      continue;
    }

    // Match **Rationale:** field
    const rationaleMatch = line.match(/^\*\*Rationale:\*\*\s*(.*)/);
    if (rationaleMatch) {
      flushField();
      currentField = "rationale";
      if (rationaleMatch[1].trim()) {
        fieldLines.push(rationaleMatch[1].trim());
      }
      continue;
    }

    // Match **Success Criteria:** field
    const criteriaMatch = line.match(/^\*\*Success Criteria:\*\*\s*(.*)/);
    if (criteriaMatch) {
      flushField();
      currentField = "success_criteria";
      if (criteriaMatch[1].trim()) {
        fieldLines.push(criteriaMatch[1].trim());
      }
      continue;
    }

    // Continuation lines for the current field
    if (currentField && line.trim()) {
      fieldLines.push(line.trim());
    }
  }

  finalizeCurrent();
  return decisions;
}
