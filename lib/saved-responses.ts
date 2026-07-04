export type SavedResponse = {
  id: string;
  content: string;
  type: string;
  savedAt: string;
};

const STORAGE_KEY = "desi-bolo-saved";

export function saveResponse(content: string, type = "response") {
  if (typeof window === "undefined" || !content.trim()) {
    return;
  }

  const savedItems = loadSavedResponses();

  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(
      [
        {
          id: crypto.randomUUID(),
          content: content.trim(),
          type,
          savedAt: new Date().toISOString(),
        },
        ...savedItems,
      ].slice(0, 30),
    ),
  );
}

export function loadSavedResponses(): SavedResponse[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return [];
    }

    return JSON.parse(stored) as SavedResponse[];
  } catch {
    return [];
  }
}
