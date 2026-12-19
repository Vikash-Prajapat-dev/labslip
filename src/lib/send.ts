import { inScreenLanguage } from "@/i18n/errors";

/** Calls one of our API routes from the browser; returns the data or a message to show. */
export async function send<T = unknown>(
  url: string,
  method: "POST" | "PATCH",
  body: unknown,
): Promise<{ data: T; error?: undefined } | { data?: undefined; error: string }> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await response.json();
    return response.ok ? { data: json as T } : { error: inScreenLanguage(json.error?.message ?? response.statusText) };
  } catch {
    return { error: inScreenLanguage("The server could not be reached") };
  }
}
