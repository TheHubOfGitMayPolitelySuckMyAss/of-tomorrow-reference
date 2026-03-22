/** Parsed task from markdown format. */
export interface ParsedTask {
  short_id: string;
  title: string;
  instructions: string;
  refs: string[];
  deps: string[];
  errors: string[];
}

/** Parse tasks.md markdown format into structured task data. */
export function parseTasksMarkdown(markdown: string): ParsedTask[] {
  const lines = markdown.split("\n");
  const tasks: ParsedTask[] = [];
  let current: ParsedTask | null = null;
  let instructionLines: string[] = [];

  function finalizeCurrent() {
    if (current) {
      current.instructions = instructionLines.join("\n").trim();
      tasks.push(current);
    }
  }

  for (const line of lines) {
    // Match task header: - [ ] **T075** — Title or - [x] **T075** — Title
    const taskMatch = line.match(/^-\s+\[[ x]\]\s+\*\*((?:[A-Z]{2,5}-)?T\d+)\*\*\s+[—–-]\s+(.+)/);
    if (taskMatch) {
      finalizeCurrent();
      const shortId = taskMatch[1];
      const title = taskMatch[2].trim();
      const errors: string[] = [];

      if (!/^(?:[A-Z]{2,5}-)?T\d+$/.test(shortId)) {
        errors.push(`Invalid short_id format: ${shortId}`);
      }
      if (!title) {
        errors.push("Missing title");
      }

      current = { short_id: shortId, title, instructions: "", refs: [], deps: [], errors };
      instructionLines = [];
      continue;
    }

    if (!current) continue;

    // Match refs line
    const refsMatch = line.match(/^\s+-\s+refs:\s*(.+)/);
    if (refsMatch) {
      current.refs = refsMatch[1].split(",").map((r) => r.trim()).filter(Boolean);
      continue;
    }

    // Match deps line
    const depsMatch = line.match(/^\s+-\s+deps:\s*(.+)/);
    if (depsMatch) {
      current.deps = depsMatch[1].split(",").map((d) => d.trim()).filter(Boolean);
      continue;
    }

    // Skip section headers and horizontal rules
    if (line.match(/^---/) || line.match(/^##\s/)) {
      finalizeCurrent();
      current = null;
      instructionLines = [];
      continue;
    }

    // Indented instruction text (markdown list item)
    const instrMatch = line.match(/^\s{2,}-\s+(.+)/);
    if (instrMatch && current) {
      instructionLines.push(instrMatch[1]);
      continue;
    }

    // Continuation lines (plain indented text)
    if (line.match(/^\s{2,}/) && current) {
      instructionLines.push(line.trim());
    }
  }

  finalizeCurrent();
  return tasks;
}
