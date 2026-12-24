import { useCallback, useState } from "react";
import { messageFor } from "./messages";

export class ApiError extends Error {
  constructor(message: string, public code: string, public field?: string) {
    super(message);
  }
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, body === undefined ? { cache: "no-store" } : {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(messageFor("offline"), "offline");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error ?? messageFor("server"), data.code ?? "server", data.field);
  return data as T;
}

/** Runs one request at a time and keeps its error for display. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const run = useCallback(async (task: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(messageFor("server"), "server"));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}

/** Opens the phone's share sheet, or copies the message. Returns a notice to show, if any. */
export async function share(text: string, url: string): Promise<string | null> {
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return null;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return null;
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "Copied. Paste it in your group chat.";
  } catch {
    return `Copy this link: ${url}`;
  }
}

const part = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", ...options }).format(new Date(iso));

export const formatDay = (iso: string) => part(iso, { month: "short", day: "numeric" });
export const formatWhen = (iso: string) =>
  `${formatDay(iso)}, ${part(iso, { hour: "numeric", minute: "2-digit" }).replace(":00", "").replace(/\s/g, " ")}`;
export const peso = (amount: number) => `₱${amount.toLocaleString("en-US")}`;
