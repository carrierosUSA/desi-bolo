import { readFileSync } from "node:fs";
import { join } from "node:path";

export type AiAction = "auto" | "translate" | "email" | "voice" | "live";

export type AiTone = "business" | "casual" | "formal";

export type AiRequest = {
  action: AiAction;
  input: string;
  originalText?: string;
  assistantName?: string;
  targetLanguage?: "Punjabi" | "English" | "Spanish" | "Auto";
  sourceLanguage?: "Punjabi" | "English" | "Spanish" | "Auto";
  tone?: AiTone;
  personALanguage?: "Punjabi" | "English" | "Spanish";
  personBLanguage?: "Punjabi" | "English" | "Spanish";
};

export type AiResponse = {
  type:
    | "translation"
    | "email"
    | "voice_translation"
    | "live_translation"
    | "general";
  detectedLanguage: "Punjabi" | "English" | "Spanish" | "Unknown";
  targetLanguage?: "Punjabi" | "English" | "Spanish";
  content: string;
  translation?: string;
  subject?: string;
  body?: string;
  originalText?: string;
  displayTitle: string;
};

export type AiErrorCode = "missing_api_key" | "openai_error" | "invalid_request";

const responseSchema = {
  name: "desi_bolo_response",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      type: {
        type: "string",
        enum: [
          "translation",
          "email",
          "voice_translation",
          "live_translation",
          "general",
        ],
      },
      detectedLanguage: {
        type: "string",
        enum: ["Punjabi", "English", "Spanish", "Unknown"],
      },
      targetLanguage: {
        type: "string",
        enum: ["Punjabi", "English", "Spanish"],
      },
      content: { type: "string" },
      translation: { type: "string" },
      subject: { type: "string" },
      body: { type: "string" },
      originalText: { type: "string" },
      displayTitle: { type: "string" },
    },
    required: [
      "type",
      "detectedLanguage",
      "targetLanguage",
      "content",
      "translation",
      "subject",
      "body",
      "originalText",
      "displayTitle",
    ],
  },
};

export const getOpenAiApiKey = () =>
  normalizeOpenAiApiKey(
    process.env.OPENAI_API_KEY ?? readEnvLocalValue("OPENAI_API_KEY"),
  );

export const hasOpenAiKey = () => Boolean(getOpenAiApiKey());

export async function runDesiBoloAi(request: AiRequest): Promise<AiResponse> {
  const apiKey = getOpenAiApiKey();

  if (!apiKey) {
    throw new AiServiceError(
      "missing_api_key",
      "OpenAI API key is not configured.",
    );
  }

  const prompt = buildPrompt(request);

  let response: Response;

  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
        input: [
          {
            role: "developer",
            content:
              "You are Desi Bolo, a premium AI communication companion for Punjabi, English, and Spanish speakers. Detect intent automatically. Return only valid JSON matching the schema. Be accurate, natural, concise, and culturally aware. For Punjabi, use clear romanized Punjabi unless the user asks for Gurmukhi.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        text: {
          format: {
            type: "json_schema",
            ...responseSchema,
          },
        },
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new AiServiceError(
      "openai_error",
      "OpenAI request timed out. Please try again.",
    );
  }

  if (!response.ok) {
    const details = await response.text();
    throw new AiServiceError("openai_error", parseOpenAiError(details));
  }

  const data = (await response.json()) as {
    output_text?: string;
    output?: Array<{
      content?: Array<{
        type?: string;
        text?: string;
      }>;
    }>;
  };
  const rawText = extractResponseText(data);

  if (!rawText) {
    throw new AiServiceError("openai_error", "OpenAI returned no text output.");
  }

  try {
    return normalizeAiResponse(JSON.parse(rawText) as AiResponse, request);
  } catch {
    throw new AiServiceError(
      "openai_error",
      "OpenAI returned an invalid response format.",
    );
  }
}

export class AiServiceError extends Error {
  code: AiErrorCode;

  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

function extractResponseText(data: {
  output_text?: string;
  output?: Array<{
    content?: Array<{
      type?: string;
      text?: string;
    }>;
  }>;
}) {
  if (data.output_text) {
    return data.output_text;
  }

  const chunks =
    data.output
      ?.flatMap((item) => item.content ?? [])
      .map((item) => item.text)
      .filter(Boolean) ?? [];

  return chunks.join("\n").trim() || undefined;
}

function buildPrompt(request: AiRequest) {
  const context = {
    task: request.action,
    input: request.input,
    originalText: request.originalText ?? request.input,
    assistantName: request.assistantName ?? "Nova",
    targetLanguage: request.targetLanguage ?? "Auto",
    sourceLanguage: request.sourceLanguage ?? "Auto",
    tone: request.tone ?? "business",
    personALanguage: request.personALanguage ?? "Punjabi",
    personBLanguage: request.personBLanguage ?? "English",
  };

  const instructions = getActionInstructions(request.action);

  return JSON.stringify({ ...context, instructions });
}

function getActionInstructions(action: AiRequest["action"]) {
  switch (action) {
    case "translate":
      return [
        "Task: AI Translation.",
        "Auto-detect the source language among Punjabi, English, and Spanish.",
        "If targetLanguage is Auto, choose the most useful target language for the user.",
        "Return type translation.",
        "Put the translated text in translation and content.",
        "Set originalText to the user's input.",
        "Use natural, accurate phrasing for Punjabi, English, and Spanish.",
      ].join(" ");

    case "email":
      return [
        "Task: Professional Email Writer.",
        "Convert the user's natural language into a polished professional email.",
        "Use the requested tone: business, casual, or formal.",
        "Return type email with subject and body filled in.",
        "Subject must be concise. Body must be complete and ready to send.",
        "Preserve the user's intent while improving clarity and professionalism.",
      ].join(" ");

    case "voice":
      return [
        "Task: Voice Translation.",
        "Input is a voice transcription already captured in the browser.",
        "Return type voice_translation.",
        "Set originalText to the exact spoken transcription.",
        "Put the translated phrase in translation and content.",
        "Choose the best target language using targetLanguage or context.",
        "Make the translation sound natural when spoken aloud.",
      ].join(" ");

    case "live":
      return [
        "Task: Live Translation Beta.",
        "Translate the speaker message into the other person's language.",
        "Return type live_translation.",
        "Keep the response conversational and easy to say back.",
      ].join(" ");

    default:
      return [
        "Task: Intent-aware communication assistant.",
        "Auto-detect whether the user needs translation, email writing, voice phrase translation, live conversation translation, or general communication help.",
        "Choose the best response type automatically.",
      ].join(" ");
  }
}

function parseOpenAiError(details: string) {
  try {
    const parsed = JSON.parse(details) as {
      error?: { message?: string };
    };

    if (parsed.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Fall through to generic message.
  }

  return "OpenAI could not complete the request. Check your API key, model, and network connection.";
}

function normalizeOpenAiApiKey(value?: string) {
  if (!value) {
    return undefined;
  }

  const cleaned = value.trim().replace(/^["']|["']$/g, "").replace(/\s+/g, "");

  if (!cleaned.startsWith("sk-")) {
    return undefined;
  }

  return cleaned;
}

function readEnvLocalValue(key: string) {
  try {
    const envLocal = readFileSync(join(process.cwd(), ".env.local"), "utf8");
    const line = envLocal
      .split("\n")
      .find((entry) => entry.trim().startsWith(`${key}=`));

    if (!line) {
      return undefined;
    }

    return normalizeOpenAiApiKey(line.slice(line.indexOf("=") + 1));
  } catch {
    return undefined;
  }
}

function normalizeAiResponse(
  response: AiResponse,
  request?: AiRequest,
): AiResponse {
  const content = response.content?.trim() ?? "";
  const translation = response.translation?.trim() || undefined;
  const subject = response.subject?.trim() || undefined;
  const body = response.body?.trim() || undefined;
  const originalText =
    response.originalText?.trim() || request?.originalText?.trim() || undefined;

  return {
    type: response.type,
    detectedLanguage: response.detectedLanguage,
    targetLanguage: response.targetLanguage,
    content: content || translation || body || subject || "No response generated.",
    translation,
    subject,
    body,
    originalText,
    displayTitle: response.displayTitle || getDisplayTitle(response.type),
  };
}

function getDisplayTitle(type: AiResponse["type"]) {
  switch (type) {
    case "translation":
      return "Translation";
    case "email":
      return "Email";
    case "voice_translation":
      return "Voice Translation";
    case "live_translation":
      return "Live Translation";
    default:
      return "Response";
  }
}
