import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  findEligibleTasks,
  parseTasksMd,
  computeSpawnPlan,
  countLogAttempts,
  findLogFile,
  setupWorktreeEnvironment,
} from "./loop";

// Mock the paths module so parseTasksMd reads our test content
vi.mock("./lib/paths", () => ({
  tasksPath: () => "/tmp/test-tasks.md",
  worktreesDir: () => "/tmp/test-worktrees",
  projectPath: (...segments: string[]) => {
    const { resolve } = require("path");
    return resolve("/tmp/test-project", ...segments);
  },
  buildHistoryDir: () => "/tmp/test-logs",
}));

// Mock supabase so loop.ts doesn't try to connect
vi.mock("./lib/supabase", () => ({
  claimTask: vi.fn(),
  updateEntity: vi.fn(),
}));

// Mock fs so we control what parseTasksMd reads
vi.mock("fs", async () => {
  const actual = await vi.importActual<typeof import("fs")>("fs");
  return {
    ...actual,
    existsSync: vi.fn(),
    readFileSync: vi.fn(),
    readdirSync: vi.fn(() => []),
    statSync: vi.fn(),
    symlinkSync: vi.fn(),
    lstatSync: vi.fn(),
  };
});

import { existsSync, readFileSync, readdirSync, symlinkSync, lstatSync } from "fs";

describe("findEligibleTasks", () => {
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

describe("parseTasksMd", () => {
  beforeEach(() => {
    vi.mocked(existsSync).mockReturnValue(true);
  });

  it("returns empty array when tasks.md does not exist", () => {
    vi.mocked(existsSync).mockReturnValue(false);
    expect(parseTasksMd()).toEqual([]);
  });

  it("parses unchecked tasks", () => {
    vi.mocked(readFileSync).mockReturnValue(
      "# Tasks\n\n- [ ] **T001** — Build the thing\n"
    );
    const tasks = parseTasksMd();
    expect(tasks).toEqual([
      { shortId: "T001", name: "Build the thing", completed: false, deps: [] },
    ]);
  });

  it("parses checked tasks", () => {
    vi.mocked(readFileSync).mockReturnValue(
      "- [x] **T001** — Already done\n"
    );
    const tasks = parseTasksMd();
    expect(tasks[0].completed).toBe(true);
  });

  it("parses deps line", () => {
    vi.mocked(readFileSync).mockReturnValue(
      "- [ ] **T003** — Depends on others\n  - deps: T001, T002\n"
    );
    const tasks = parseTasksMd();
    expect(tasks[0].deps).toEqual(["T001", "T002"]);
  });

  it("parses multiple tasks with mixed state", () => {
    vi.mocked(readFileSync).mockReturnValue(
      [
        "# Tasks",
        "",
        "- [x] **T001** — First task",
        "- [ ] **T002** — Second task",
        "  - deps: T001",
        "- [ ] **T003** — Third task",
        "  - deps: T001, T002",
      ].join("\n")
    );
    const tasks = parseTasksMd();
    expect(tasks).toHaveLength(3);
    expect(tasks[0]).toEqual({ shortId: "T001", name: "First task", completed: true, deps: [] });
    expect(tasks[1]).toEqual({ shortId: "T002", name: "Second task", completed: false, deps: ["T001"] });
    expect(tasks[2]).toEqual({ shortId: "T003", name: "Third task", completed: false, deps: ["T001", "T002"] });
  });

  it("handles empty deps line", () => {
    vi.mocked(readFileSync).mockReturnValue(
      "- [ ] **T001** — No real deps\n  - deps: \n"
    );
    const tasks = parseTasksMd();
    expect(tasks[0].deps).toEqual([]);
  });
});

describe("computeSpawnPlan", () => {
  const task = (id: string) => ({ shortId: id, name: `Task ${id}`, completed: false, deps: [] });

  it("stops when no eligible and no active agents", () => {
    const plan = computeSpawnPlan([], 0, 5, 999, 0);
    expect(plan.shouldContinue).toBe(false);
    expect(plan.toSpawn).toEqual([]);
  });

  it("continues when no eligible but agents are active", () => {
    const plan = computeSpawnPlan([], 2, 5, 999, 0);
    expect(plan.shouldContinue).toBe(true);
    expect(plan.toSpawn).toEqual([]);
  });

  it("spawns eligible tasks up to available slots", () => {
    const eligible = [task("T001"), task("T002"), task("T003")];
    const plan = computeSpawnPlan(eligible, 0, 2, 999, 0);
    expect(plan.toSpawn).toHaveLength(2);
    expect(plan.toSpawn.map((t) => t.shortId)).toEqual(["T001", "T002"]);
    expect(plan.shouldContinue).toBe(true);
  });

  it("respects maxTasks remaining", () => {
    const eligible = [task("T001"), task("T002"), task("T003")];
    // maxTasks=5, already spawned 4 → only 1 remaining
    const plan = computeSpawnPlan(eligible, 0, 5, 5, 4);
    expect(plan.toSpawn).toHaveLength(1);
    expect(plan.shouldContinue).toBe(false); // hit max
  });

  it("continues when slots are full but tasks are eligible", () => {
    const eligible = [task("T001")];
    // 3 active, maxParallel=3 → 0 slots
    const plan = computeSpawnPlan(eligible, 3, 3, 999, 0);
    expect(plan.shouldContinue).toBe(true);
    expect(plan.toSpawn).toEqual([]);
  });

  it("accounts for active agents when calculating slots", () => {
    const eligible = [task("T001"), task("T002"), task("T003")];
    // maxParallel=5, 3 active → 2 slots
    const plan = computeSpawnPlan(eligible, 3, 5, 999, 0);
    expect(plan.toSpawn).toHaveLength(2);
  });

  it("stops after hitting maxTasks exactly", () => {
    const eligible = [task("T001"), task("T002")];
    // maxTasks=3, already spawned 1 → 2 remaining, spawns 2 → total 3 = maxTasks
    const plan = computeSpawnPlan(eligible, 0, 5, 3, 1);
    expect(plan.toSpawn).toHaveLength(2);
    expect(plan.shouldContinue).toBe(false);
  });

  it("takes the smaller of slots and remaining tasks", () => {
    const eligible = [task("T001"), task("T002"), task("T003"), task("T004")];
    // 2 slots available, but only 1 remaining in maxTasks budget
    const plan = computeSpawnPlan(eligible, 3, 5, 2, 1);
    expect(plan.toSpawn).toHaveLength(1);
    expect(plan.shouldContinue).toBe(false);
  });
});

describe("countLogAttempts", () => {
  it("returns 0 for empty content", () => {
    expect(countLogAttempts("")).toBe(0);
  });

  it("returns 0 for content with no attempt headers", () => {
    expect(countLogAttempts("# T001 — Some task\nJust notes")).toBe(0);
  });

  it("counts a single attempt", () => {
    const content = `# T001 — Task
## Attempt 1
**Approach:** Try something
**Result:** In Progress`;
    expect(countLogAttempts(content)).toBe(1);
  });

  it("counts multiple attempts", () => {
    const content = `# T001 — Task
## Attempt 1
**Approach:** First try
**Result:** Failed

## Attempt 2
**Approach:** Second try
**Result:** Failed

## Attempt 3
**Approach:** Third try
**Result:** In Progress`;
    expect(countLogAttempts(content)).toBe(3);
  });

  it("does not count non-standard attempt headers", () => {
    const content = `# T001 — Task
## Attempt 1
Some content
### Attempt 2 (nested)
## Not Attempt`;
    expect(countLogAttempts(content)).toBe(1);
  });
});

describe("findLogFile", () => {
  beforeEach(() => {
    vi.mocked(existsSync).mockReturnValue(true);
  });

  it("returns null if logs directory does not exist", () => {
    vi.mocked(existsSync).mockReturnValue(false);
    expect(findLogFile("/tmp/logs", "T001")).toBeNull();
  });

  it("returns null if no matching log file", () => {
    vi.mocked(readdirSync).mockReturnValue(["T002-other.md"] as any);
    expect(findLogFile("/tmp/logs", "T001")).toBeNull();
  });

  it("finds a matching log file", () => {
    vi.mocked(readdirSync).mockReturnValue(["T001-build-thing.md", "T002-other.md"] as any);
    const result = findLogFile("/tmp/logs", "T001");
    expect(result).toBe("/tmp/logs/T001-build-thing.md");
  });

  it("ignores files that start with the short_id but don't have a dash", () => {
    vi.mocked(readdirSync).mockReturnValue(["T001notes.md"] as any);
    expect(findLogFile("/tmp/logs", "T001")).toBeNull();
  });
});

describe("setupWorktreeEnvironment", () => {
  const worktreePath = "/tmp/test-worktree";
  // projectPath() resolves to /tmp/test-project via the mock

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("symlinks .oftomorrow and node_modules from project root", () => {
    // Target exists in project root, doesn't exist in worktree
    vi.mocked(existsSync).mockImplementation((p) => {
      const path = String(p);
      if (path.includes("/tmp/test-project/.oftomorrow")) return true;
      if (path.includes("/tmp/test-project/node_modules")) return true;
      return false;
    });
    vi.mocked(lstatSync).mockImplementation(() => {
      throw new Error("ENOENT");
    });

    setupWorktreeEnvironment(worktreePath);

    expect(symlinkSync).toHaveBeenCalledTimes(2);
    expect(symlinkSync).toHaveBeenCalledWith(
      "/tmp/test-project/.oftomorrow",
      expect.stringContaining(".oftomorrow")
    );
    expect(symlinkSync).toHaveBeenCalledWith(
      "/tmp/test-project/node_modules",
      expect.stringContaining("node_modules")
    );
  });

  it("skips items that don't exist in project root", () => {
    vi.mocked(existsSync).mockReturnValue(false);

    setupWorktreeEnvironment(worktreePath);

    expect(symlinkSync).not.toHaveBeenCalled();
  });

  it("skips items that already exist in worktree", () => {
    // Target exists in project root
    vi.mocked(existsSync).mockReturnValue(true);
    // Already exists in worktree (lstatSync succeeds)
    vi.mocked(lstatSync).mockReturnValue({ isSymbolicLink: () => true } as any);

    setupWorktreeEnvironment(worktreePath);

    expect(symlinkSync).not.toHaveBeenCalled();
  });

  it("handles symlinkSync errors gracefully", () => {
    vi.mocked(existsSync).mockImplementation((p) => {
      return String(p).includes("/tmp/test-project/");
    });
    vi.mocked(lstatSync).mockImplementation(() => {
      throw new Error("ENOENT");
    });
    vi.mocked(symlinkSync).mockImplementation(() => {
      throw new Error("EEXIST");
    });

    // Should not throw
    expect(() => setupWorktreeEnvironment(worktreePath)).not.toThrow();
  });
});
