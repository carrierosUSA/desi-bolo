import { NextResponse } from "next/server";
import { hasOpenAiKey } from "@/lib/ai";

export async function GET() {
  return NextResponse.json({
    configured: hasOpenAiKey(),
    model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
  });
}
