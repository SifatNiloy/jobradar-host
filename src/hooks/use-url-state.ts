"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Primitive = string | number | boolean;
type Shape = Record<string, Primitive>;

/**
 * Keeps a flat state object in the URL query string, so filters and the current page survive
 * reloads, can be shared as links, and work with the browser's back/forward buttons.
 * Values equal to their default are omitted from the URL to keep it short.
 *
 * Components using this hook must render inside a <Suspense> boundary (useSearchParams).
 */
export function useUrlState<T extends Shape>(defaults: T) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const state = useMemo(() => {
    const out = { ...defaults };
    for (const key of Object.keys(defaults) as (keyof T)[]) {
      const raw = searchParams.get(key as string);
      if (raw === null) continue;
      const def = defaults[key];
      if (typeof def === "number") {
        const n = Number(raw);
        if (!Number.isNaN(n)) out[key] = n as T[keyof T];
      } else if (typeof def === "boolean") {
        out[key] = (raw === "1" || raw === "true") as T[keyof T];
      } else {
        out[key] = raw as T[keyof T];
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const setState = useCallback(
    (patch: Partial<T>, options: { push?: boolean } = {}) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        const def = defaults[key];
        if (value === undefined || value === def || value === "") params.delete(key);
        else params.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
      }
      const qs = params.toString();
      const url = qs ? `${pathname}?${qs}` : pathname;
      if (options.push) router.push(url, { scroll: false });
      else router.replace(url, { scroll: false });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pathname, router, searchParams]
  );

  const reset = useCallback(
    (keep: (keyof T)[] = []) => {
      const params = new URLSearchParams();
      for (const k of keep) {
        const v = searchParams.get(k as string);
        if (v !== null) params.set(k as string, v);
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  return [state, setState, reset] as const;
}
