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
    expect(decisions[0].errors).toEqual([]);
  });

  it("parses 5-letter prefix", () => {
    const md = `### ABCDE-D100 — Max prefix length

**Rationale:** Valid prefix.

---`;
    const decisions = parseDecisionsMarkdown(md);
    expect(decisions).toHaveLength(1);
    expect(decisions[0].short_id).toBe("ABCDE-D100");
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
    expect(decisions[1].short_id).toBe("PUB-D002");
    expect(decisions[0].errors).toEqual([]);
    expect(decisions[1].errors).toEqual([]);
  });
});
