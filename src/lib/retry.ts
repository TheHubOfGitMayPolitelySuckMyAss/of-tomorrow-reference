export interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  onRetry?: (error: unknown, attempt: number) => void;
}

const DEFAULT_OPTIONS: RetryOptions = {
  maxAttempts: 3,
  baseDelayMs: 100,
  maxDelayMs: 5000,
};

/** Network error codes/messages that warrant a retry. */
const RETRYABLE_PATTERNS = [
  "econnrefused",
  "econnreset",
  "etimedout",
  "enotfound",
  "eai_again",
  "fetch failed",
];

/**
 * Returns true if the error is a transient network error worth retrying.
 * Application-level errors (validation, auth, not-found) are NOT retried.
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return RETRYABLE_PATTERNS.some((pattern) => msg.includes(pattern));
  }
  return false;
}

/**
 * Execute an async function with exponential backoff retry.
 * Only retries on network errors — application errors throw immediately.
 */
export async function withRetry<T>(
  fn: () => PromiseLike<T>,
  options?: Partial<RetryOptions>,
): Promise<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  let lastError: unknown;

  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt === opts.maxAttempts) break;

      // Only retry on transient network errors
      if (!isRetryableError(error)) throw error;

      const delay = Math.min(
        opts.baseDelayMs * Math.pow(2, attempt - 1),
        opts.maxDelayMs,
      );

      opts.onRetry?.(error, attempt);

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}
