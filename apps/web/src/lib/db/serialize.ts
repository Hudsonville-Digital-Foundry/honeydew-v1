/**
 * Serialization helpers for converting between typed domain objects
 * and the plain-JSON format stored in the HomeSyncDO.
 *
 * Dates are stored as Unix milliseconds in the sync layer.
 */

export function toTs(d: Date | null | undefined): number | null {
  return d instanceof Date ? d.getTime() : null;
}

export function fromTs(n: unknown): Date | null {
  return typeof n === "number" ? new Date(n) : null;
}

export function fromTsRequired(n: unknown): Date {
  return typeof n === "number" ? new Date(n) : new Date();
}
