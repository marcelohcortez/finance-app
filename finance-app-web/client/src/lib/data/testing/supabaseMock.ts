import { vi } from "vitest";

export type QueryResult = { data?: unknown; error?: unknown };

/**
 * Builds a chainable stand-in for the Supabase query builder: every
 * chain method returns the same builder, and awaiting the builder at
 * any point resolves to `result` (mirroring supabase-js's thenable).
 */
export function createQueryBuilder(result: QueryResult) {
  const builder: Record<string, ReturnType<typeof vi.fn>> & {
    then: (onFulfilled: (value: QueryResult) => unknown, onRejected?: (reason: unknown) => unknown) => Promise<unknown>;
  } = {} as never;

  for (const name of ["select", "insert", "update", "delete", "eq", "order", "limit"]) {
    builder[name] = vi.fn(() => builder);
  }
  builder.single = vi.fn(() => Promise.resolve(result));
  builder.then = (onFulfilled, onRejected) => Promise.resolve(result).then(onFulfilled, onRejected);

  return builder;
}
