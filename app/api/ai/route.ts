import { NextResponse } from "next/server";
import {
  AiServiceError,
  hasOpenAiKey,
  runDesiBoloAi,
  type AiRequest,
} from "@/lib/ai";

export async function GET() {
  return NextResponse.json({
    configured: hasOpenAiKey(),
    model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
  });
}

export async function POST(request: Request) {
  try {
    if (!hasOpenAiKey()) {
      return NextResponse.json(
        {
          error: {
            code: "missing_api_key",
            message:
              "OpenAI API key is not configured. Add OPENAI_API_KEY to .env.local, then try again.",
          },
        },
        { status: 503 },
      );
    }

    const body = (await request.json()) as Partial<AiRequest>;

    if (!body.input?.trim()) {
      return NextResponse.json(
        {
          error: {
            code: "invalid_request",
            message: "Please enter a message before sending.",
          },
        },
        { status: 400 },
      );
    }

    const result = await runDesiBoloAi({
      action: body.action ?? "auto",
      input: body.input,
      originalText: body.originalText,
      assistantName: body.assistantName,
      sourceLanguage: body.sourceLanguage,
      targetLanguage: body.targetLanguage,
      tone: body.tone,
      personALanguage: body.personALanguage,
      personBLanguage: body.personBLanguage,
    });

    return NextResponse.json({ result });
  } catch (error) {
    if (error instanceof AiServiceError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        { status: error.code === "missing_api_key" ? 503 : 500 },
      );
    }

    return NextResponse.json(
      {
        error: {
          code: "openai_error",
          message: "Something went wrong while generating the AI response.",
        },
      },
      { status: 500 },
    );
  }
}
