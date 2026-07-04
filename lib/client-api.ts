import type { AiRequest, AiResponse } from "@/lib/ai";

export type AiApiError = {
  code: string;
  message: string;
};

export type AiStatus = {
  configured: boolean;
  model: string;
};

const REQUEST_TIMEOUT_MS = 60_000;

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("The request timed out. Please try again.");
    }

    throw new Error("Network error. Check your connection and try again.");
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function getAiStatus(): Promise<AiStatus> {
  const response = await fetchWithTimeout("/api/ai", { cache: "no-store" });
  return (await response.json()) as AiStatus;
}

export async function requestAi(
  body: AiRequest,
): Promise<{ result?: AiResponse; error?: AiApiError }> {
  try {
    const response = await fetchWithTimeout("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = (await response.json()) as {
      result?: AiResponse;
      error?: AiApiError;
    };

    if (!response.ok || !data.result) {
      return {
        error: data.error ?? {
          code: "openai_error",
          message: "Nova could not generate a response.",
        },
      };
    }

    return data;
  } catch (error) {
    return {
      error: {
        code: "openai_error",
        message:
          error instanceof Error
            ? error.message
            : "Nova could not generate a response.",
      },
    };
  }
}
