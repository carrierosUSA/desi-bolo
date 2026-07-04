type SpeechRecognitionResultEventLike = {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
};

type SpeechRecognitionErrorEventLike = {
  error: string;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const speechLangMap: Record<string, string> = {
  Auto: "en-US",
  Punjabi: "pa-IN",
  English: "en-US",
  Spanish: "es-ES",
};

export function getSpeechRecognition() {
  if (typeof window === "undefined") {
    return null;
  }

  const browserWindow = window as typeof window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

  return (
    browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition ?? null
  );
}

export function getRecognitionLanguage(language: string) {
  return speechLangMap[language] ?? "en-US";
}

export function speakText(text: string, language?: string) {
  if (!("speechSynthesis" in window) || !text.trim()) {
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language ? getRecognitionLanguage(language) : "en-US";
  window.speechSynthesis.speak(utterance);
}

export function startVoiceRecognition({
  language,
  onInterim,
  onFinal,
  onError,
  onEnd,
}: {
  language: string;
  onInterim: (transcript: string) => void;
  onFinal: (transcript: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}) {
  const SpeechRecognition = getSpeechRecognition();

  if (!SpeechRecognition) {
    onError("Speech recognition is not supported in this browser.");
    onEnd();
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = getRecognitionLanguage(language);
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    let interim = "";
    let finalTranscript = "";

    for (let index = 0; index < event.results.length; index += 1) {
      const result = event.results[index];
      const transcript = result?.[0]?.transcript ?? "";

      if (result?.isFinal) {
        finalTranscript += transcript;
      } else {
        interim += transcript;
      }
    }

    if (interim) {
      onInterim(interim);
    }

    if (finalTranscript.trim()) {
      onFinal(finalTranscript.trim());
    }
  };

  recognition.onerror = (event) => {
    onError(
      event.error === "not-allowed"
        ? "Microphone permission was denied."
        : "Voice transcription failed. Try again or type your message.",
    );
    onEnd();
  };

  recognition.onend = onEnd;
  recognition.start();

  return recognition;
}
