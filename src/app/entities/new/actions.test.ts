import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock dependencies before importing the module under test
vi.mock("@/lib/config", () => ({
  getConfig: () => ({
    company_id: "test-company",
    supabase: {
      url: "https://test.supabase.co",
      publishable_key: "test-key",
      secret_key: "test-secret",
    },
  }),
}));

vi.mock("@/lib/ulid", () => ({
  generateId: () => "test-ulid-001",
}));

const mockFrom = vi.fn();
const mockInsert = vi.fn();
const mockSelect = vi.fn();
const mockSingle = vi.fn();
const mockEq = vi.fn();
const mockLike = vi.fn();
const mockOrder = vi.fn();
const mockLimit = vi.fn();

vi.mock("@/lib/supabase", () => {
  return {
    getSupabaseClient: () => ({
      from: mockFrom,
    }),
    createEntity: vi.fn().mockResolvedValue({ id: "test-ulid-001" }),
    listEntityTemplates: vi.fn().mockResolvedValue([]),
    projectId: () => "test-project-id",
  };
});

vi.mock("@/lib/file-storage", () => ({
  storeInputOutput: vi.fn().mockImplementation((_id, _field, data) => data),
}));

describe("generateNextShortId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Chain: from().select().eq().like().order().limit()
    mockLimit.mockResolvedValue({ data: [] });
    mockOrder.mockReturnValue({ limit: mockLimit });
    mockLike.mockReturnValue({ order: mockOrder });
    mockEq.mockReturnValue({ like: mockLike });
    mockSelect.mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ select: mockSelect });
  });

  it("generates T001 when no existing tasks", async () => {
    const { generateNextShortId } = await import("./actions");

    const result = await generateNextShortId("task");
    expect(result).toBe("T001");
    expect(mockLike).toHaveBeenCalledWith("short_id", "T%");
  });

  it("generates D004 when max existing is D003", async () => {
    mockLimit.mockResolvedValue({
      data: [
        { short_id: "D003" },
        { short_id: "D002" },
        { short_id: "D001" },
      ],
    });

    const { generateNextShortId } = await import("./actions");

    const result = await generateNextShortId("decision");
    expect(result).toBe("D004");
  });

  it("uses first 3 chars for unknown slug", async () => {
    const { generateNextShortId } = await import("./actions");

    const result = await generateNextShortId("custom_type");
    expect(result).toBe("CUS001");
    expect(mockLike).toHaveBeenCalledWith("short_id", "CUS%");
  });

  it("handles high numbers with proper padding", async () => {
    mockLimit.mockResolvedValue({
      data: [{ short_id: "T999" }],
    });

    const { generateNextShortId } = await import("./actions");

    const result = await generateNextShortId("task");
    expect(result).toBe("T1000");
  });
});

describe("createNewEntity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates entity with basic fields", async () => {
    const { createEntity } = await import("@/lib/supabase");
    const { createNewEntity } = await import("./actions");

    const result = await createNewEntity({
      templateId: "tmpl-task",
      name: "Test Task",
      status: "pending",
      attributes: { priority: "high" },
      shortId: "T100",
    });

    expect(result.success).toBe(true);
    expect(result.entityId).toBe("test-ulid-001");
    expect(createEntity).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Test Task",
        template_id: "tmpl-task",
        status: "pending",
        short_id: "T100",
      })
    );
  });

  it("returns error on failure", async () => {
    const { createEntity } = await import("@/lib/supabase");
    (createEntity as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error("DB error")
    );

    const { createNewEntity } = await import("./actions");

    const result = await createNewEntity({
      templateId: "tmpl-task",
      name: "Failing Task",
      status: "pending",
      attributes: {},
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("DB error");
  });
});
