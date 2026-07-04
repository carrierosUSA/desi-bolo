"use client";

import { useEffect, useState } from "react";
import type { AiAction, AiTone } from "@/lib/ai";
import { getAiStatus, requestAi } from "@/lib/client-api";
import {
  clearConversation,
  createMessage,
  loadConversation,
  saveConversation,
  welcomeMessage,
  type ConversationMessage,
} from "@/lib/conversation-history";
import {
  speakText,
  startVoiceRecognition,
} from "@/lib/speech";
import { getLoadingLabel, inferAction, inferTargetLanguage } from "@/lib/intent";
import { defaultSettings, loadSettings, saveSettings } from "@/lib/settings";
import { saveResponse } from "@/lib/saved-responses";

type Language = "Auto" | "Punjabi" | "English" | "Spanish";
type Shortcut = {
  icon: string;
  title: string;
  label: string;
  action: AiAction;
  prompt: string;
};

const shortcuts: Shortcut[] = [
  {
    icon: "🌍",
    title: "Translate",
    label: "Punjabi, English, Spanish",
    action: "translate",
    prompt: "How do you say money in Spanish?",
  },
  {
    icon: "✉️",
    title: "Email Writer",
    label: "Business, casual, formal",
    action: "email",
    prompt: "Write a professional email to my broker that my truck is late.",
  },
  {
    icon: "🎤",
    title: "Voice Translation",
    label: "Speech to translated audio",
    action: "voice",
    prompt: "Translate this voice note.",
  },
  {
    icon: "📞",
    title: "Live Translation (Beta)",
    label: "Two-way conversation",
    action: "live",
    prompt: "Person A says: I need to park my truck here.",
  },
];

const suggestions = [
  "How do you say money in Spanish?",
  "Write a professional email to my broker.",
  "Explain this in Punjabi.",
  "Translate this voice note.",
];

export default function Home() {
  const [assistantName, setAssistantName] = useState(defaultSettings.assistantName);
  const [input, setInput] = useState("");
  const [targetLanguage, setTargetLanguage] = useState<Language>(
    defaultSettings.targetLanguage,
  );
  const [tone, setTone] = useState<AiTone>(defaultSettings.tone);
  const [pendingAction, setPendingAction] = useState<AiAction>("auto");
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("Thinking...");
  const [isListening, setIsListening] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);
  const [messages, setMessages] = useState<ConversationMessage[]>([
    welcomeMessage(),
  ]);

  const normalizedAssistantName = assistantName.trim() || "Nova";

  useEffect(() => {
    const settings = loadSettings();
    setAssistantName(settings.assistantName);
    setTargetLanguage(settings.targetLanguage);
    setTone(settings.tone);
    setMessages(loadConversation());
    setHistoryReady(true);
  }, []);

  useEffect(() => {
    if (!historyReady) {
      return;
    }

    saveSettings({
      assistantName,
      targetLanguage,
      tone,
    });
    saveConversation(messages);
  }, [assistantName, historyReady, messages, targetLanguage, tone]);

  useEffect(() => {
    let isMounted = true;

    const checkApiStatus = async () => {
      try {
        const data = await getAiStatus();

        if (isMounted) {
          setApiConfigured(data.configured);
        }
      } catch {
        if (isMounted) {
          setApiConfigured(false);
        }
      }
    };

    void checkApiStatus();
    const interval = window.setInterval(() => {
      if (apiConfigured === false) {
        void checkApiStatus();
      }
    }, 3000);

    return () => {
      isMounted = false;
      window.clearInterval(interval);
    };
  }, [apiConfigured]);

  const sendMessage = async (
    override?: string,
    action?: AiAction,
    originalText?: string,
  ) => {
    const prompt = (override ?? input ?? "").trim();
    const resolvedAction = inferAction(prompt, action ?? pendingAction);
    const resolvedTargetLanguage = inferTargetLanguage(prompt, targetLanguage);

    if (!prompt || isLoading) {
      return;
    }

    setInput("");
    setLoadingLabel(getLoadingLabel(resolvedAction));
    setIsLoading(true);
    setMessages((current) => [
      ...current,
      createMessage({ role: "user", content: prompt }),
    ]);

    try {
      const data = await requestAi({
        action: resolvedAction,
        input: prompt,
        originalText: originalText ?? (resolvedAction === "voice" ? prompt : undefined),
        assistantName: normalizedAssistantName,
        targetLanguage: resolvedTargetLanguage,
        tone,
        personALanguage: "Punjabi",
        personBLanguage: "English",
      });

      if (data.error || !data.result) {
        if (data.error?.code === "missing_api_key") {
          setApiConfigured(false);
        }

        throw new Error(
          data.error?.message ?? "Nova could not generate a response.",
        );
      }

      const result = data.result;
      setApiConfigured(true);

      setMessages((current) => [
        ...current,
        createMessage({
          role: "assistant",
          kind: result.displayTitle,
          content: result.content,
          result,
        }),
      ]);

      if (
        (resolvedAction === "voice" || result.type === "voice_translation") &&
        (result.translation || result.content)
      ) {
        speakText(result.translation ?? result.content, result.targetLanguage);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.";

      setMessages((current) => [
        ...current,
        createMessage({
          role: "assistant",
          kind: "Error",
          content: message,
          error: message,
        }),
      ]);
    } finally {
      setIsLoading(false);
      setPendingAction("auto");
    }
  };

  const clearHistory = () => {
    clearConversation();
    setMessages([welcomeMessage()]);
  };

  const startVoiceInput = () => {
    if (isLoading || isListening) {
      return;
    }

    setPendingAction("voice");
    setLoadingLabel("Listening...");
    setIsListening(true);

    startVoiceRecognition({
      language: targetLanguage,
      onInterim: (transcript) => setInput(transcript),
      onFinal: (transcript) => {
        setInput(transcript);
        void sendMessage(transcript, "voice", transcript);
      },
      onError: (message) => {
        setMessages((current) => [
          ...current,
          createMessage({
            role: "assistant",
            kind: "Error",
            content: message,
            error: message,
          }),
        ]);
      },
      onEnd: () => setIsListening(false),
    });
  };

  const activeLoadingLabel = isListening ? "Listening..." : loadingLabel;

  return (
    <main className="min-h-screen overflow-hidden bg-[#f5f5f7] text-[#1d1d1f]">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_20%_0%,rgba(255,255,255,0.95),transparent_34%),radial-gradient(circle_at_80%_10%,rgba(210,218,232,0.7),transparent_32%),linear-gradient(180deg,#f9fafb_0%,#eef0f4_100%)]" />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-5 sm:px-6 lg:px-8">
        <Header />

        <Hero />

        {apiConfigured === false && <SetupPanel />}

        <CommunicationBox
          assistantName={normalizedAssistantName}
          input={input}
          isCheckingSetup={apiConfigured === null}
          isListening={isListening}
          isLoading={isLoading || isListening}
          loadingLabel={activeLoadingLabel}
          messages={messages}
          onInputChange={setInput}
          onMicClick={startVoiceInput}
          onSend={() => sendMessage()}
        />

        <section className="mx-auto grid w-full max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {shortcuts.map((shortcut) => (
            <ShortcutCard
              key={shortcut.title}
              shortcut={shortcut}
              active={pendingAction === shortcut.action}
              onClick={() => {
                setPendingAction(shortcut.action);
                setInput(shortcut.prompt);
              }}
            />
          ))}
        </section>

        <section className="mx-auto flex w-full max-w-5xl flex-wrap justify-center gap-2">
          {suggestions.map((suggestion) => (
            <button
              className="rounded-full border border-white/80 bg-white/75 px-4 py-2.5 text-sm font-medium text-[#424245] shadow-sm backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
              key={suggestion}
              type="button"
              onClick={() => setInput(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </section>

        <SettingsPanel
          assistantName={assistantName}
          targetLanguage={targetLanguage}
          tone={tone}
          onAssistantNameChange={setAssistantName}
          onTargetLanguageChange={setTargetLanguage}
          onToneChange={setTone}
          onClearHistory={clearHistory}
        />
      </div>
    </main>
  );
}

function Header() {
  return (
    <header className="sticky top-3 z-20 mx-auto flex w-full max-w-6xl items-center justify-between rounded-[28px] border border-white/80 bg-white/70 px-4 py-3 shadow-[0_18px_70px_rgba(29,29,31,0.08)] backdrop-blur-2xl">
      <a className="flex items-center gap-3" href="#">
        <span className="grid size-10 place-items-center rounded-[18px] bg-[#1d1d1f] text-sm font-semibold text-white">
          DB
        </span>
        <span className="text-base font-semibold tracking-[-0.02em]">
          Desi Bolo
        </span>
      </a>
      <a
        className="rounded-full bg-[#f5f5f7] px-4 py-2 text-sm font-semibold text-[#424245] transition hover:bg-[#1d1d1f] hover:text-white"
        href="#settings"
      >
        Settings
      </a>
    </header>
  );
}

function Hero() {
  return (
    <section className="mx-auto w-full max-w-4xl pt-7 text-center sm:pt-12">
      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#86868b]">
        DESI BOLO
      </p>
      <h1 className="mt-5 text-5xl font-semibold tracking-[-0.06em] text-balance sm:text-7xl">
        Your AI Communication Companion
      </h1>
      <p className="mx-auto mt-5 max-w-2xl text-xl leading-8 tracking-[-0.02em] text-[#424245] sm:text-2xl">
        Communicate naturally in Punjabi, English, and Spanish.
      </p>
      <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-[#6e6e73] sm:text-lg">
        Translate, write professional emails, and have natural conversations
        with AI.
      </p>
    </section>
  );
}

function SetupPanel() {
  return (
    <section className="mx-auto w-full max-w-5xl rounded-[32px] border border-[#f2d3a0] bg-[#fff8ea]/90 p-5 shadow-[0_24px_80px_rgba(138,97,22,0.1)] backdrop-blur-2xl sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8a6116]">
        Setup required
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em]">
        Add your OpenAI API key to enable real AI responses.
      </h2>
      <p className="mt-3 text-sm leading-6 text-[#6e6e73]">
        Create a `.env.local` file in the project root, add
        `OPENAI_API_KEY=your_key_here`, then restart `npm run dev`. You can also
        set `OPENAI_MODEL`, otherwise the app uses `gpt-4.1-mini`.
      </p>
    </section>
  );
}

function CommunicationBox({
  assistantName,
  input,
  isCheckingSetup,
  isListening,
  isLoading,
  loadingLabel,
  messages,
  onInputChange,
  onMicClick,
  onSend,
}: Readonly<{
  assistantName: string;
  input: string;
  isCheckingSetup: boolean;
  isListening: boolean;
  isLoading: boolean;
  loadingLabel: string;
  messages: ConversationMessage[];
  onInputChange: (value: string) => void;
  onMicClick: () => void;
  onSend: () => void;
}>) {
  return (
    <section className="mx-auto w-full max-w-5xl rounded-[36px] border border-white/80 bg-white/75 p-3 shadow-[0_32px_110px_rgba(29,29,31,0.12)] backdrop-blur-2xl sm:p-5">
      <div className="grid gap-4 lg:grid-cols-[1fr_0.78fr]">
        <div className="rounded-[30px] bg-[#fbfbfd] p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#86868b]">
                Intent-aware input
              </p>
              <p className="mt-1 text-sm text-[#6e6e73]">
                Nova decides whether this is translation, email, message, or
                explanation.
              </p>
            </div>
            <span className="hidden rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#6e6e73] shadow-sm sm:inline-flex">
              {isCheckingSetup ? "Checking setup" : "AI Companion"}
            </span>
          </div>

          <textarea
            className="min-h-36 w-full resize-none bg-transparent text-xl leading-8 tracking-[-0.02em] outline-none placeholder:text-[#a1a1a6] disabled:opacity-60 sm:min-h-44 sm:text-2xl"
            placeholder="Type or speak naturally..."
            value={input ?? ""}
            disabled={isLoading}
            onChange={(event) => onInputChange(event.target.value)}
          />

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-black/5 pt-4">
            <button
              className={`grid size-12 place-items-center rounded-full text-lg shadow-sm transition hover:scale-[1.03] hover:shadow-md ${
                isListening
                  ? "bg-[#1d1d1f] text-white"
                  : "bg-white text-[#1d1d1f]"
              }`}
              type="button"
              aria-label="Push to talk"
              disabled={isLoading}
              onClick={onMicClick}
            >
              🎤
            </button>
            <button
              className="inline-flex min-h-12 items-center rounded-full bg-[#1d1d1f] px-6 text-sm font-semibold text-white shadow-lg shadow-black/10 transition hover:bg-black hover:shadow-black/20 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              disabled={isLoading || !input.trim()}
              onClick={onSend}
            >
              {isLoading ? loadingLabel : "Send"}
            </button>
          </div>
        </div>

        <div className="rounded-[30px] bg-[#f5f5f7] p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#86868b]">
            Conversation
          </p>
          <div className="mt-4 flex max-h-[460px] flex-col gap-3 overflow-y-auto pr-1">
            {messages.map((message) => (
              <ChatBubble
                assistantName={assistantName}
                key={message.id}
                message={message}
              />
            ))}
            {isLoading && (
              <LoadingBubble
                assistantName={assistantName}
                label={loadingLabel}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function ChatBubble({
  assistantName,
  message,
}: Readonly<{
  assistantName: string;
  message: ConversationMessage;
}>) {
  const isUser = message.role === "user";
  const isError = Boolean(message.error);

  return (
    <div
      className={`rounded-[24px] p-4 shadow-sm ${
        isUser
          ? "ml-8 bg-[#1d1d1f] text-white"
          : isError
            ? "mr-8 border border-[#f2d3a0] bg-[#fff8ea] text-[#8a6116]"
            : "mr-8 border border-white/80 bg-white text-[#1d1d1f]"
      }`}
    >
      <p
        className={`text-xs font-semibold uppercase tracking-[0.16em] ${
          isUser ? "text-white/55" : "text-[#86868b]"
        }`}
      >
        {isUser ? "You" : message.kind ?? assistantName}
      </p>
      {message.result ? (
        <StructuredResult result={message.result} />
      ) : (
        <p className="mt-2 whitespace-pre-line text-sm leading-6">
          {message.content}
        </p>
      )}
      {!isUser && !isError && message.result && (
        <OutputActions
          body={message.result.body}
          listenLanguage={message.result.targetLanguage}
          responseType={message.result.type}
          subject={message.result.subject}
          value={
            message.result.body ??
            message.result.translation ??
            message.result.content
          }
        />
      )}
    </div>
  );
}

function StructuredResult({
  result,
}: Readonly<{ result: NonNullable<ConversationMessage["result"]> }>) {
  if (result.type === "email") {
    return (
      <div className="mt-3 space-y-3">
        <ResultBlock title="Subject" value={result.subject ?? ""} />
        <ResultBlock title="Body" value={result.body ?? result.content} />
      </div>
    );
  }

  if (result.type === "voice_translation") {
    return (
      <div className="mt-3 space-y-3">
        <ResultBlock title="Transcription" value={result.originalText ?? ""} />
        <ResultBlock
          title="Translation"
          value={result.translation ?? result.content}
        />
        <p className="text-xs leading-5 text-[#86868b]">
          Detected {result.detectedLanguage}
          {result.targetLanguage ? ` → ${result.targetLanguage}` : ""}
        </p>
      </div>
    );
  }

  if (result.type === "translation") {
    return (
      <div className="mt-3 space-y-3">
        {result.originalText && (
          <ResultBlock title="Original" value={result.originalText} />
        )}
        <ResultBlock
          title="Translation"
          value={result.translation ?? result.content}
        />
        <p className="text-xs leading-5 text-[#86868b]">
          Detected {result.detectedLanguage}
          {result.targetLanguage ? ` → ${result.targetLanguage}` : ""}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3">
      {result.originalText && (
        <ResultBlock title="Original" value={result.originalText} />
      )}
      <ResultBlock title="Response" value={result.translation || result.content} />
      <p className="text-xs leading-5 text-[#86868b]">
        Detected {result.detectedLanguage}
        {result.targetLanguage ? ` → ${result.targetLanguage}` : ""}
      </p>
    </div>
  );
}

function ResultBlock({
  title,
  value,
}: Readonly<{
  title: string;
  value: string;
}>) {
  return (
    <div className="rounded-[18px] bg-[#f5f5f7] p-3">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#86868b]">
        {title}
      </p>
      <p className="mt-2 whitespace-pre-line text-sm leading-6">{value}</p>
    </div>
  );
}

function LoadingBubble({
  assistantName,
  label,
}: Readonly<{
  assistantName: string;
  label: string;
}>) {
  return (
    <div className="mr-8 rounded-[24px] border border-white/80 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#86868b]">
        {assistantName}
      </p>
      <p className="mt-2 text-sm text-[#6e6e73]">{label}</p>
      <div className="mt-3 flex gap-1.5">
        <span className="size-2 animate-pulse rounded-full bg-[#86868b]" />
        <span className="size-2 animate-pulse rounded-full bg-[#86868b] [animation-delay:120ms]" />
        <span className="size-2 animate-pulse rounded-full bg-[#86868b] [animation-delay:240ms]" />
      </div>
    </div>
  );
}

function ShortcutCard({
  shortcut,
  active,
  onClick,
}: Readonly<{
  shortcut: Shortcut;
  active: boolean;
  onClick: () => void;
}>) {
  return (
    <button
      className={`group rounded-[28px] border p-5 text-left shadow-sm backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-[0_24px_70px_rgba(29,29,31,0.1)] ${
        active
          ? "border-[#1d1d1f]/15 bg-white"
          : "border-white/80 bg-white/65"
      }`}
      type="button"
      onClick={onClick}
    >
      <span className="text-3xl" aria-hidden="true">
        {shortcut.icon}
      </span>
      <h2 className="mt-5 text-xl font-semibold tracking-[-0.03em]">
        {shortcut.title}
      </h2>
      <p className="mt-2 text-sm leading-6 text-[#6e6e73]">{shortcut.label}</p>
      <span className="mt-5 inline-flex text-sm font-semibold text-[#424245] transition group-hover:translate-x-1">
        Shortcut only
      </span>
    </button>
  );
}

function OutputActions({
  value,
  subject,
  body,
  listenLanguage,
  responseType,
}: Readonly<{
  value: string;
  subject?: string;
  body?: string;
  listenLanguage?: string;
  responseType?: string;
}>) {
  return (
    <div className="mt-4 flex flex-wrap gap-2 border-t border-black/5 pt-4">
      {subject && <CopyAction label="Copy Subject" value={subject} />}
      {body && <CopyAction label="Copy Body" value={body} />}
      {!subject && !body && <CopyAction label="Copy" value={value} />}
      <ListenAction language={listenLanguage} value={body ?? value} />
      <SaveAction responseType={responseType} value={body ?? value} />
    </div>
  );
}

function ActionButton({
  children,
  onClick,
}: Readonly<{
  children: React.ReactNode;
  onClick?: () => void;
}>) {
  return (
    <button
      className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#424245] shadow-sm transition hover:bg-[#1d1d1f] hover:text-white"
      type="button"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function CopyAction({
  label,
  value,
}: Readonly<{
  label: string;
  value: string;
}>) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <ActionButton onClick={copy}>{copied ? "Copied" : label}</ActionButton>
  );
}

function ListenAction({
  value,
  language,
}: Readonly<{
  value: string;
  language?: string;
}>) {
  return (
    <ActionButton onClick={() => speakText(value, language)}>Listen</ActionButton>
  );
}

function SaveAction({
  value,
  responseType,
}: Readonly<{
  value: string;
  responseType?: string;
}>) {
  const [saved, setSaved] = useState(false);

  const save = () => {
    saveResponse(value, responseType ?? "response");
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1400);
  };

  return <ActionButton onClick={save}>{saved ? "Saved" : "Save"}</ActionButton>;
}

function SettingsPanel({
  assistantName,
  targetLanguage,
  tone,
  onAssistantNameChange,
  onTargetLanguageChange,
  onToneChange,
  onClearHistory,
}: Readonly<{
  assistantName: string;
  targetLanguage: Language;
  tone: AiTone;
  onAssistantNameChange: (value: string) => void;
  onTargetLanguageChange: (value: Language) => void;
  onToneChange: (value: AiTone) => void;
  onClearHistory: () => void;
}>) {
  return (
    <section
      className="mx-auto mb-8 w-full max-w-5xl rounded-[32px] border border-white/80 bg-white/65 p-5 shadow-[0_24px_80px_rgba(29,29,31,0.08)] backdrop-blur-2xl sm:p-6"
      id="settings"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#86868b]">
        Settings
      </p>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <label className="block">
          <span className="text-sm font-semibold">Assistant Name</span>
          <div className="mt-2 flex gap-2">
            <input
              className="min-h-12 min-w-0 flex-1 rounded-full border border-black/5 bg-[#f5f5f7] px-4 text-base font-semibold outline-none transition focus:bg-white focus:shadow-[0_0_0_4px_rgba(0,0,0,0.04)]"
              value={assistantName}
              onChange={(event) => onAssistantNameChange(event.target.value)}
              aria-label="Assistant Name"
            />
            <button
              className="min-h-12 rounded-full bg-[#1d1d1f] px-5 text-sm font-semibold text-white shadow-lg shadow-black/10 transition hover:bg-black"
              type="button"
            >
              Change
            </button>
          </div>
        </label>
        <label className="block">
          <span className="text-sm font-semibold">Preferred Language</span>
          <select
            className="mt-2 min-h-12 w-full rounded-full border border-black/5 bg-[#f5f5f7] px-4 text-sm font-semibold outline-none transition focus:bg-white focus:shadow-[0_0_0_4px_rgba(0,0,0,0.04)]"
            value={targetLanguage}
            onChange={(event) =>
              onTargetLanguageChange(event.target.value as Language)
            }
          >
            {["Auto", "Punjabi", "English", "Spanish"].map((language) => (
              <option key={language}>{language}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-semibold">Email Tone</span>
          <select
            className="mt-2 min-h-12 w-full rounded-full border border-black/5 bg-[#f5f5f7] px-4 text-sm font-semibold capitalize outline-none transition focus:bg-white focus:shadow-[0_0_0_4px_rgba(0,0,0,0.04)]"
            value={tone}
            onChange={(event) => onToneChange(event.target.value as AiTone)}
          >
            {["business", "casual", "formal"].map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4 flex justify-end">
        <button
          className="min-h-10 rounded-full bg-[#f5f5f7] px-5 text-sm font-semibold text-[#424245] transition hover:bg-[#1d1d1f] hover:text-white"
          type="button"
          onClick={onClearHistory}
        >
          Clear conversation history
        </button>
      </div>
    </section>
  );
}
