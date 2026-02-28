"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, VolumeX } from "lucide-react";
import VoiceInput from "./VoiceInput";
import { createStory, getStory } from "@/lib/api";
import type { ChatMessage } from "@/lib/types";
import { cn, generateId } from "@/lib/utils";

interface Props {
  onStoryReady?: (storyId: string) => void;
}

export default function AvatarMode({ onStoryReady }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [muted, setMuted] = useState(false);
  const [storyId, setStoryId] = useState<string | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      synthRef.current = window.speechSynthesis;
    }
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!synthRef.current || muted) return;
      synthRef.current.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      utt.rate = 0.95;
      utt.pitch = 0.9;
      utt.lang = "en-US";
      utt.onstart = () => setSpeaking(true);
      utt.onend = () => setSpeaking(false);
      utt.onerror = () => setSpeaking(false);
      synthRef.current.speak(utt);
    },
    [muted]
  );

  const pollAndRespond = useCallback(
    async (id: string) => {
      const maxAttempts = 60;
      for (let i = 0; i < maxAttempts; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        try {
          const { story } = await getStory(id);
          if (story.status === "complete") {
            const responseText = story.content
              ? story.content.slice(0, 500)
              : `Your story "${story.title}" is ready.`;
            setMessages((prev) => [
              ...prev,
              {
                id: generateId(),
                role: "sage",
                content: responseText,
                timestamp: new Date(),
                story_id: id,
              },
            ]);
            setStoryId(id);
            setProcessing(false);
            speak(responseText.slice(0, 200));
            onStoryReady?.(id);
            return;
          }
          if (story.status === "error") {
            const errText =
              "I had trouble weaving that story. Try a different topic.";
            setMessages((prev) => [
              ...prev,
              {
                id: generateId(),
                role: "sage",
                content: errText,
                timestamp: new Date(),
              },
            ]);
            setProcessing(false);
            speak(errText);
            return;
          }
        } catch {
          /* continue */
        }
      }
      setProcessing(false);
    },
    [speak, onStoryReady]
  );

  const handleTranscript = async (text: string) => {
    setMessages((prev) => [
      ...prev,
      { id: generateId(), role: "user", content: text, timestamp: new Date() },
    ]);
    setProcessing(true);

    try {
      const { story } = await createStory({ topic: text, mode: "avatar" });
      if (story.status === "complete") {
        const responseText = story.content
          ? story.content.slice(0, 500)
          : `Your story "${story.title}" is ready.`;
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "sage",
            content: responseText,
            timestamp: new Date(),
            story_id: story.id,
          },
        ]);
        setStoryId(story.id);
        setProcessing(false);
        speak(responseText.slice(0, 200));
        onStoryReady?.(story.id);
      } else {
        speak("I'm weaving your story now. One moment.");
        pollAndRespond(story.id);
      }
    } catch {
      const errText = "Something went wrong. Please try again.";
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "sage",
          content: errText,
          timestamp: new Date(),
        },
      ]);
      setProcessing(false);
      speak(errText);
    }
  };

  return (
    <div className="flex h-full flex-col items-center">
      <div className="relative my-8 flex flex-col items-center gap-4">
        <div className="relative">
          <motion.div
            animate={
              speaking
                ? { scale: [1, 1.15, 1], opacity: [0.7, 1, 0.7] }
                : processing
                  ? { rotate: 360 }
                  : { scale: [1, 1.05, 1], opacity: [0.8, 1, 0.8] }
            }
            transition={
              speaking
                ? { duration: 0.6, repeat: Infinity }
                : processing
                  ? { duration: 3, repeat: Infinity, ease: "linear" }
                  : { duration: 3, repeat: Infinity, ease: "easeInOut" }
            }
            className="h-32 w-32 rounded-full sm:h-40 sm:w-40"
            style={{
              background:
                "radial-gradient(circle at 40% 40%, #fbbf24, #f59e0b, #d97706, #92400e)",
              boxShadow: speaking
                ? "0 0 60px rgba(245, 158, 11, 0.5), 0 0 120px rgba(245, 158, 11, 0.2)"
                : "0 0 40px rgba(245, 158, 11, 0.3)",
            }}
          />
          {speaking && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0.4 }}
              animate={{ scale: 1.8, opacity: 0 }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="absolute inset-0 rounded-full border-2 border-sage-gold/30"
            />
          )}
        </div>

        <div className="text-center">
          <p className="text-lg font-semibold text-white">Sage Meridian</p>
          <p className="text-sm text-slate-400">
            {speaking
              ? "Speaking..."
              : processing
                ? "Thinking..."
                : "Listening"}
          </p>
        </div>

        <button
          onClick={() => {
            setMuted((m) => !m);
            if (synthRef.current) synthRef.current.cancel();
            setSpeaking(false);
          }}
          className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-slate-400 transition-colors hover:bg-sage-muted/30"
        >
          {muted ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
          {muted ? "Unmute" : "Mute"} voice
        </button>
      </div>

      <div className="w-full flex-1 overflow-y-auto px-4">
        <div className="mx-auto max-w-md space-y-3 pb-4">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "flex",
                  msg.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
                    msg.role === "user"
                      ? "bg-blue-600 text-white"
                      : "glass text-slate-200"
                  )}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.story_id && (
                    <a
                      href={`/story/${msg.story_id}`}
                      className="mt-1 inline-block text-sage-gold hover:underline"
                    >
                      View Story →
                    </a>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {storyId && (
        <div className="w-full border-t border-sage-border/30 px-4 py-3 text-center">
          <a
            href={`/story/${storyId}`}
            className="inline-flex items-center gap-2 rounded-full bg-sage-gold px-6 py-2.5 text-sm font-semibold text-sage-dark transition-transform hover:scale-105"
          >
            View Story
          </a>
        </div>
      )}

      <div className="w-full border-t border-sage-border/30">
        <VoiceInput onTranscript={handleTranscript} disabled={processing} />
      </div>
    </div>
  );
}
