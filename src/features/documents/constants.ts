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

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return "\u2014"
  if (bytes === 0) return "0 B"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}
