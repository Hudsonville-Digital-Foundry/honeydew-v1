/**
 * Returns a stable client ID for this browser session.
 * Stored in sessionStorage so each tab gets a unique ID, preventing
 * the sync engine from broadcasting mutations back to the sender.
 */
export function getOrCreateClientId(): string {
  if (typeof sessionStorage === "undefined") return "ssr";
  const key = "honeydew:clientId";
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
  }
  return id;
}
