import { ulid } from "ulid";

/** Generate a new ULID for use as a primary key. */
export function generateId(): string {
  return ulid();
}
