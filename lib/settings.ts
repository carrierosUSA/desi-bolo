import type { AiTone } from "@/lib/ai";
import type { AppLanguage } from "@/lib/intent";

export type AppSettings = {
  assistantName: string;
  targetLanguage: AppLanguage;
  tone: AiTone;
};

const STORAGE_KEY = "desi-bolo-settings";

export const defaultSettings: AppSettings = {
  assistantName: "Nova",
  targetLanguage: "Auto",
  tone: "business",
};

export function loadSettings(): AppSettings {
  if (typeof window === "undefined") {
    return defaultSettings;
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return defaultSettings;
    }

    return { ...defaultSettings, ...(JSON.parse(stored) as AppSettings) };
  } catch {
    return defaultSettings;
  }
}

export function saveSettings(settings: AppSettings) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
