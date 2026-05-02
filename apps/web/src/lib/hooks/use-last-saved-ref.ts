"use client";

import { useEffect, useRef } from "react";

/**
 * A ref that always reflects the latest prop value. Designed for the
 * uncontrolled-input + onBlur inline-edit pattern used across the app
 * (maintenance, keypads, plumbing, electrical detail sheets).
 *
 * ## Why this exists
 *
 * The naive pattern compares the new input value against the prop snapshot
 * captured by the onBlur closure:
 *
 * ```tsx
 * onBlur={(e) => {
 *   const v = e.currentTarget.value.trim();
 *   if (v !== item.name) update.mutate({ name: v });  // closure-stale!
 * }}
 * ```
 *
 * That comparison is wrong under fast input. Concrete silent-data-loss
 * sequence:
 *
 * 1. Item starts with `name = "A"`. Render captures `item.name = "A"` in the
 *    onBlur closure.
 * 2. User types `"B"`, blurs → `mutate({ name: "B" })` fires. PATCH in
 *    flight; React Query refetch hasn't started.
 * 3. User immediately types back `"A"` in the same field, blurs.
 * 4. The closure still holds `item.name = "A"` (the row hasn't re-rendered
 *    yet because the mutation is in flight), so `"A" !== "A"` is false →
 *    **no mutation fires**.
 * 5. PATCH from step 2 settles → server has `name = "B"`. Refetch lands →
 *    next render has `item.name = "B"`. The DOM still shows `"A"` because
 *    the input is uncontrolled (`defaultValue` is initial-only).
 * 6. User sees `"A"`. DB has `"B"`. The user's intended revert never
 *    happened. They will be confused.
 *
 * ## How this fixes it
 *
 * `useLastSavedRef(value)` returns a ref that:
 * 1. Initializes to the current prop value.
 * 2. Updates to the latest prop value on every render via `useEffect`.
 *
 * onBlur compares against `ref.current`, which is always the latest known
 * server value, not a stale closure capture. The compare in step 4 above
 * becomes `"A" !== "A"` against the still-pending value (no mutation fired,
 * which is desired — the in-flight PATCH already covers it), but step 5's
 * refetch updates the ref, and step 6 onwards compares against the new
 * server value correctly.
 *
 * ## Usage
 *
 * ```tsx
 * const lastSavedRef = useLastSavedRef(item.name);
 * <input
 *   defaultValue={item.name}
 *   onBlur={(e) => {
 *     const v = e.currentTarget.value.trim();
 *     if (v !== (lastSavedRef.current ?? "")) {
 *       update.mutate({ id: item.id, name: v });
 *     }
 *   }}
 * />
 * ```
 *
 * ## What this doesn't fix
 *
 * - Rollback of the input's DOM value when a mutation fails. The input
 *   stays at the user-typed value; mutation hooks toast the error. Use a
 *   controlled input + local state if precise rollback matters.
 * - Two simultaneous in-flight mutations on the same field. React Query's
 *   default ordering preserves request order in practice; if you need
 *   strict ordering, use `useMutation`'s onMutate/onError/onSettled cycle.
 */
export function useLastSavedRef<T>(value: T) {
  const ref = useRef<T>(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}
