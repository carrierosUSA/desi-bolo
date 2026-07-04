import type { AiAction } from "@/lib/ai";

export type AppLanguage = "Auto" | "Punjabi" | "English" | "Spanish";

export function inferAction(input: string, pendingAction: AiAction): AiAction {
  if (pendingAction !== "auto") {
    return pendingAction;
  }

  const lower = input.toLowerCase();

  if (
    lower.includes("email") ||
    lower.includes("broker") ||
    lower.includes("write to") ||
    lower.includes(" likh")
  ) {
    return "email";
  }

  if (
    lower.includes("voice note") ||
    lower.includes("spoken") ||
    lower.includes("say out loud")
  ) {
    return "voice";
  }

  if (lower.includes("person a") || lower.includes("live translation")) {
    return "live";
  }

  if (
    lower.includes("translate") ||
    lower.includes("how do you say") ||
    lower.includes("in spanish") ||
    lower.includes("in punjabi") ||
    lower.includes("in english") ||
    lower.includes("samjhao") ||
    lower.includes("kehnde")
  ) {
    return "translate";
  }

  return "auto";
}

export function inferTargetLanguage(
  input: string,
  preferredLanguage: AppLanguage,
): AppLanguage {
  if (preferredLanguage !== "Auto") {
    return preferredLanguage;
  }

  const lower = input.toLowerCase();

  if (lower.includes("spanish") || lower.includes("español")) {
    return "Spanish";
  }

  if (lower.includes("punjabi") || lower.includes("pañjabi")) {
    return "Punjabi";
  }

  if (lower.includes("english") || lower.includes("english ch")) {
    return "English";
  }

  return "Auto";
}

export function getLoadingLabel(action: AiAction, isListening = false) {
  if (isListening) {
    return "Listening...";
  }

  switch (action) {
    case "translate":
      return "Translating...";
    case "email":
      return "Writing email...";
    case "voice":
      return "Translating voice...";
    case "live":
      return "Translating conversation...";
    default:
      return "Thinking...";
  }
}
