import { describe, it, expect } from "vitest";
import { parseDecisionsMarkdown } from "./parse-decisions";

describe("parseDecisionsMarkdown", () => {
  it("parses unprefixed decision IDs", () => {
    const md = `### D001 — Use Postgres

**Rationale:** It's reliable.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].short_id).toBe("D001");
    expect(decisions[0].prefix).toBe("");
    expect(decisions[0].statement).toBe("Use Postgres");
    expect(decisions[0].errors).toEqual([]);
  });

  it("parses business-prefixed decision IDs", () => {
    const md = `### PUB-D003 — Publish weekly

**Rationale:** Consistency matters.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].short_id).toBe("PUB-D003");
    expect(decisions[0].prefix).toBe("PUB-");
    expect(decisions[0].statement).toBe("Publish weekly");
    expect(decisions[0].errors).toEqual([]);
  });

  it("parses 2-letter prefix", () => {
    const md = `### LQ-D001 — Liquor decision

**Rationale:** Because reasons.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].short_id).toBe("LQ-D001");
    expect(decisions[0].prefix).toBe("LQ-");
    expect(decisions[0].errors).toEqual([]);
  });

  it("parses 5-letter prefix", () => {
    const md = `### ABCDE-D100 — Max prefix length

**Rationale:** Valid prefix.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].short_id).toBe("ABCDE-D100");
    expect(decisions[0].prefix).toBe("ABCDE-");
    expect(decisions[0].errors).toEqual([]);
  });

  it("rejects 1-letter prefix", () => {
    const md = `### A-D001 — Too short

**Rationale:** Bad prefix.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(0);
  });

  it("rejects 6-letter prefix", () => {
    const md = `### ABCDEF-D001 — Too long

**Rationale:** Bad prefix.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(0);
  });

  it("parses mix of prefixed and unprefixed decisions", () => {
    const md = `### D001 — Plain decision

**Rationale:** Reason one.

---

### PUB-D002 — Prefixed decision

**Rationale:** Reason two.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(2);
    expect(decisions[0].short_id).toBe("D001");
    expect(decisions[0].prefix).toBe("");
    expect(decisions[1].short_id).toBe("PUB-D002");
    expect(decisions[1].prefix).toBe("PUB-");
    expect(decisions[0].errors).toEqual([]);
    expect(decisions[1].errors).toEqual([]);
  });

  it("parses bare heading without ID", () => {
    const md = `### Use Postgres for everything

**Rationale:** It's reliable and well-supported.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].short_id).toBe("");
    expect(decisions[0].prefix).toBe("");
    expect(decisions[0].statement).toBe("Use Postgres for everything");
    expect(decisions[0].rationale).toBe("It's reliable and well-supported.");
    expect(decisions[0].errors).toEqual([]);
  });

  it("parses bare heading with success criteria", () => {
    const md = `### Dark theme by default

**Rationale:** Better for developer experience.

**Success Criteria:** All pages render in dark mode.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].statement).toBe("Dark theme by default");
    expect(decisions[0].successCriteria).toBe("All pages render in dark mode.");
    expect(decisions[0].errors).toEqual([]);
  });

  it("parses mix of bare headings and ID-bearing decisions", () => {
    const md = `### Use TypeScript everywhere

**Rationale:** Type safety.

---

### PUB-D001 — Weekly publishing cadence

**Rationale:** Consistency builds audience.

---

### Keep it simple

**Rationale:** Complexity kills projects.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(3);
    expect(decisions[0].short_id).toBe("");
    expect(decisions[0].prefix).toBe("");
    expect(decisions[0].statement).toBe("Use TypeScript everywhere");
    expect(decisions[1].short_id).toBe("PUB-D001");
    expect(decisions[1].prefix).toBe("PUB-");
    expect(decisions[1].statement).toBe("Weekly publishing cadence");
    expect(decisions[2].short_id).toBe("");
    expect(decisions[2].prefix).toBe("");
    expect(decisions[2].statement).toBe("Keep it simple");
  });

  it("skips ID-only heading without trailing text (e.g. ### D001)", () => {
    const md = `### D001

**Rationale:** Should be skipped because D001 looks like an ID that failed the stricter regex.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(0);
  });

  it("skips prefixed ID-only heading without trailing text (e.g. ### PUB-D001)", () => {
    const md = `### PUB-D001

**Rationale:** Should be skipped.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(0);
  });

  it("flags missing rationale on bare heading", () => {
    const md = `### No rationale provided

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].errors).toContain("Missing rationale");
  });
});
