import { describe, it, expect, vi } from "vitest";
import { withRetry, isRetryableError } from "./retry";

describe("isRetryableError", () => {
  it.each([
    "ECONNREFUSED",
    "ECONNRESET",
    "ETIMEDOUT",
    "ENOTFOUND",
    "EAI_AGAIN",
    "fetch failed",
  ])("returns true for network error: %s", (code) => {
    expect(isRetryableError(new Error(`connect ${code}`))).toBe(true);
  });

  it("returns true for mixed-case messages", () => {
    expect(isRetryableError(new Error("Connect ECONNRESET by peer"))).toBe(true);
  });

  it("returns false for application errors", () => {
    expect(isRetryableError(new Error("duplicate key value"))).toBe(false);
    expect(isRetryableError(new Error("permission denied"))).toBe(false);
    expect(isRetryableError(new Error("invalid input syntax"))).toBe(false);
  });

  it("returns false for non-Error values", () => {
    expect(isRetryableError("string error")).toBe(false);
    expect(isRetryableError(null)).toBe(false);
    expect(isRetryableError(undefined)).toBe(false);
    expect(isRetryableError(42)).toBe(false);
  });
});

describe("withRetry", () => {
  it("returns the result on first success", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const result = await withRetry(fn);
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries on network error and succeeds", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("fetch failed"))
      .mockResolvedValue("recovered");

    const result = await withRetry(fn, { baseDelayMs: 1 });
    expect(result).toBe("recovered");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("does not retry on application errors", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("duplicate key value"));

    await expect(withRetry(fn, { baseDelayMs: 1 })).rejects.toThrow(
      "duplicate key value",
    );
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("throws after exhausting all retries", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));

    await expect(
      withRetry(fn, { maxAttempts: 3, baseDelayMs: 1 }),
    ).rejects.toThrow("ECONNREFUSED");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("calls onRetry callback with error and attempt number", async () => {
    const onRetry = vi.fn();
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("ETIMEDOUT"))
      .mockRejectedValueOnce(new Error("ETIMEDOUT"))
      .mockResolvedValue("ok");

    await withRetry(fn, { baseDelayMs: 1, maxAttempts: 3, onRetry });

    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenCalledWith(expect.any(Error), 1);
    expect(onRetry).toHaveBeenCalledWith(expect.any(Error), 2);
  });

  it("respects maxDelayMs cap", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("ECONNRESET"))
      .mockResolvedValue("ok");

    const start = Date.now();
    await withRetry(fn, { baseDelayMs: 100, maxDelayMs: 50 });
    const elapsed = Date.now() - start;

    // Should be capped at ~50ms, not 100ms
    expect(elapsed).toBeLessThan(100);
  });

  it("uses exponential backoff timing", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValue("ok");

    const start = Date.now();
    await withRetry(fn, { baseDelayMs: 50, maxAttempts: 3 });
    const elapsed = Date.now() - start;

    // First retry: 50ms, second retry: 100ms → total ~150ms
    expect(elapsed).toBeGreaterThanOrEqual(100);
  });
});
