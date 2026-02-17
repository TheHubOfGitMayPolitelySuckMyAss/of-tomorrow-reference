import { describe, it, expect } from "vitest";
import { findEligibleTasks } from "./loop";

describe("loop", () => {
  const tasks = [
    { shortId: "T001", name: "First", completed: true, deps: [] },
    { shortId: "T002", name: "Second", completed: false, deps: ["T001"] },
    { shortId: "T003", name: "Third", completed: false, deps: ["T001", "T002"] },
    { shortId: "T004", name: "Fourth", completed: false, deps: [] },
    { shortId: "T005", name: "Fifth", completed: true, deps: [] },
  ];

  it("finds tasks with all deps completed", () => {
    const eligible = findEligibleTasks(tasks);
    const ids = eligible.map((t) => t.shortId);
    expect(ids).toContain("T002"); // deps: T001 (completed)
    expect(ids).toContain("T004"); // no deps
  });

  it("excludes tasks with incomplete deps", () => {
    const eligible = findEligibleTasks(tasks);
    const ids = eligible.map((t) => t.shortId);
    expect(ids).not.toContain("T003"); // deps: T001 + T002, T002 not done
  });

  it("excludes completed tasks", () => {
    const eligible = findEligibleTasks(tasks);
    const ids = eligible.map((t) => t.shortId);
    expect(ids).not.toContain("T001");
    expect(ids).not.toContain("T005");
  });

  it("returns empty when no tasks eligible", () => {
    const allBlocked = [
      { shortId: "T001", name: "First", completed: false, deps: ["T002"] },
      { shortId: "T002", name: "Second", completed: false, deps: ["T001"] },
    ];
    expect(findEligibleTasks(allBlocked)).toHaveLength(0);
  });
});
