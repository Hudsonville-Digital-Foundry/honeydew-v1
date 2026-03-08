export const FREE_TIER_LIMIT = 100 * 1024 * 1024 // 100 MB
export const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB

export const VALID_CATEGORIES = [
  "warranty",
  "manual",
  "receipt",
  "permit",
  "other",
] as const

export const CATEGORY_LABELS: Record<string, string> = {
  warranty: "Warranty",
  manual: "Manual",
  receipt: "Receipt",
  permit: "Permit",
  other: "Other",
}

export function formatBytes(bytes: number | null): string {
  if (!bytes) return "\u2014"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}
