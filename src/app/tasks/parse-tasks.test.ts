import { describe, it, expect } from "vitest";
import { parseTasksMarkdown } from "./parse-tasks";

describe("parseTasksMarkdown", () => {
  it("parses unprefixed task IDs", () => {
    const md = `- [ ] **T001** — Build the thing
  - refs: D001
  - deps: T000
  - Some instructions here`;
    const tasks = parseTasksMarkdown(md);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].short_id).toBe("T001");
    expect(tasks[0].title).toBe("Build the thing");
    expect(tasks[0].refs).toEqual(["D001"]);
    expect(tasks[0].deps).toEqual(["T000"]);
    expect(tasks[0].errors).toEqual([]);
  });

  it("parses business-prefixed task IDs", () => {
    const md = `- [ ] **PUB-T001** — Publish article
  - refs: D002
  - Instructions for publishing`;
    const tasks = parseTasksMarkdown(md);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].short_id).toBe("PUB-T001");
    expect(tasks[0].title).toBe("Publish article");
    expect(tasks[0].errors).toEqual([]);
  });

  it("parses 2-letter prefix", () => {
    const md = `- [x] **LQ-T042** — Liquor task`;
    const tasks = parseTasksMarkdown(md);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].short_id).toBe("LQ-T042");
    expect(tasks[0].errors).toEqual([]);
  });

  it("parses 5-letter prefix", () => {
    const md = `- [ ] **ABCDE-T100** — Max prefix length`;
    const tasks = parseTasksMarkdown(md);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].short_id).toBe("ABCDE-T100");
    expect(tasks[0].errors).toEqual([]);
  });

  it("rejects 1-letter prefix", () => {
    const md = `- [ ] **A-T001** — Too short prefix`;
    const tasks = parseTasksMarkdown(md);
    expect(tasks).toHaveLength(0);
  });

  it("rejects 6-letter prefix", () => {
    const md = `- [ ] **ABCDEF-T001** — Too long prefix`;
    const tasks = parseTasksMarkdown(md);
    expect(tasks).toHaveLength(0);
  });

  it("parses mix of prefixed and unprefixed tasks", () => {
    const md = `- [ ] **T001** — Plain task
  - Some instructions

- [ ] **PUB-T002** — Prefixed task
  - Other instructions`;
    const tasks = parseTasksMarkdown(md);
    expect(tasks).toHaveLength(2);
    expect(tasks[0].short_id).toBe("T001");
    expect(tasks[1].short_id).toBe("PUB-T002");
    expect(tasks[0].errors).toEqual([]);
    expect(tasks[1].errors).toEqual([]);
  });
});
