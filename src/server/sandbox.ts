import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Per-visitor sandbox for the public demo (DEMO_MODE=1 and DEMO_SANDBOX=1).
 *
 * Every visitor gets a random id in a cookie. All data a visitor saves (profile, resumes, tracker,
 * memory) is written to a private folder named after that id, never to the shared demo data and never
 * to the owner's real /data folder. Folders are deleted after SANDBOX_TTL_HOURS.
 */
export const SANDBOX_ENABLED = process.env.DEMO_MODE === "1" && process.env.DEMO_SANDBOX === "1";

export const SANDBOX_COOKIE = "jr_sid";
export const SANDBOX_HEADER = "x-jr-sid";

/** Only 32 lowercase hex characters are accepted, so an id can never escape the sandbox folder. */
export const SID_PATTERN = /^[a-f0-9]{32}$/;

const als = new AsyncLocalStorage<{ sid: string | null }>();

export function currentSandboxId(): string | null {
  const sid = als.getStore()?.sid ?? null;
  return sid && SID_PATTERN.test(sid) ? sid : null;
}

/** Wraps an API route handler so that everything it does runs inside the visitor's sandbox. */
export function sandboxed<A extends unknown[], R>(handler: (...args: A) => R): (...args: A) => R {
  if (!SANDBOX_ENABLED) return handler;
  return (...args: A): R => {
    const req = args[0] as { headers?: Headers } | undefined;
    const sid = req?.headers?.get?.(SANDBOX_HEADER) ?? null;
    return als.run({ sid }, () => handler(...args));
  };
}
