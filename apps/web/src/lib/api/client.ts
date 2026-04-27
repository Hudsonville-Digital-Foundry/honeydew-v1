"use client";

import { toApiError } from "./errors";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app";

type JsonInit = Omit<RequestInit, "body"> & { json?: unknown };

async function request<T>(path: string, init: JsonInit = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const finalHeaders: HeadersInit = {
    ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
    ...headers,
  };
  const body = json !== undefined ? JSON.stringify(json) : (rest as RequestInit).body;

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    body,
    headers: finalHeaders,
    credentials: "include", // send Better Auth session cookie
  });

  if (!res.ok) throw await toApiError(res);

  if (res.status === 204) return undefined as T;

  const ct = res.headers.get("Content-Type") ?? "";
  if (!ct.includes("application/json")) return undefined as T;

  return (await res.json()) as T;
}

export const apiClient = {
  get: <T>(path: string, init?: Omit<JsonInit, "json">) =>
    request<T>(path, { ...init, method: "GET" }),
  post: <T>(path: string, json?: unknown, init?: Omit<JsonInit, "json">) =>
    request<T>(path, { ...init, method: "POST", json }),
  patch: <T>(path: string, json?: unknown, init?: Omit<JsonInit, "json">) =>
    request<T>(path, { ...init, method: "PATCH", json }),
  put: <T>(path: string, json?: unknown, init?: Omit<JsonInit, "json">) =>
    request<T>(path, { ...init, method: "PUT", json }),
  delete: <T = void>(path: string, init?: Omit<JsonInit, "json">) =>
    request<T>(path, { ...init, method: "DELETE" }),
  /**
   * Multipart form upload. Pass a fully-formed `FormData`.
   * Do not set Content-Type manually — the browser sets the multipart boundary.
   */
  upload: async <T>(path: string, form: FormData): Promise<T> => {
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      body: form,
      credentials: "include",
    });
    if (!res.ok) throw await toApiError(res);
    return (await res.json()) as T;
  },
};
