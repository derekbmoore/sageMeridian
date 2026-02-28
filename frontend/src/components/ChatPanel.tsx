"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Loader2, ExternalLink } from "lucide-react";
import { createStory, getStory } from "@/lib/api";
import type { ChatMessage, InteractionMode } from "@/lib/types";
import { cn, generateId } from "@/lib/utils";

interface Props {
  mode: InteractionMode;
  onStoryReady?: (storyId: string) => void;
}

export default function ChatPanel({ mode, onStoryReady }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "sage",
      content:
        "Hello, I'm Sage. What story would you like me to tell? Give me a topic, a question, or a spark of curiosity.",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [storyId, setStoryId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const pollStory = useCallback(
    async (id: string) => {
      const maxAttempts = 60;
      for (let i = 0; i < maxAttempts; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        try {
          const { story } = await getStory(id);
          if (story.status === "complete") {
            setMessages((prev) => [
              ...prev,
              {
                id: generateId(),
                role: "sage",
                content: story.content
                  ? `${story.title}\n\n${story.content.slice(0, 400)}${story.content.length > 400 ? "..." : ""}`
                  : `Your story "${story.title}" is ready.`,
                timestamp: new Date(),
                story_id: id,
              },
            ]);
            setStoryId(id);
            setLoading(false);
            onStoryReady?.(id);
            return;
          }
          if (story.status === "error") {
            setMessages((prev) => [
              ...prev,
              {
                id: generateId(),
                role: "sage",
                content:
                  "I encountered an issue crafting that story. Please try again with a different topic.",
                timestamp: new Date(),
              },
            ]);
            setLoading(false);
            return;
          }
        } catch {
          /* keep polling */
        }
      }
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "sage",
          content: "The story is taking longer than expected. Check back soon.",
          timestamp: new Date(),
        },
      ]);
      setLoading(false);
    },
    [onStoryReady]
  );

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: generateId(),
      role: "user",
      content: text,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    setMessages((prev) => [
      ...prev,
      {
        id: "thinking",
        role: "sage",
        content: "Weaving your story...",
        timestamp: new Date(),
      },
    ]);

    try {
      const { story } = await createStory({ topic: text, mode });
      setMessages((prev) => prev.filter((m) => m.id !== "thinking"));

      if (story.status === "complete") {
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "sage",
            content: story.content
              ? `${story.title}\n\n${story.content.slice(0, 400)}${story.content.length > 400 ? "..." : ""}`
              : `Your story "${story.title}" is ready.`,
            timestamp: new Date(),
            story_id: story.id,
          },
        ]);
        setStoryId(story.id);
        setLoading(false);
        onStoryReady?.(story.id);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "sage",
            content: "I'm crafting something for you. One moment...",
            timestamp: new Date(),
          },
        ]);
        pollStory(story.id);
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== "thinking"));
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "sage",
          content:
            "Something went wrong reaching the story forge. Please try again.",
          timestamp: new Date(),
        },
      ]);
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-2xl space-y-4">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className={cn(
                  "flex",
                  msg.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[70%]",
                    msg.role === "user"
                      ? "bg-blue-600 text-white"
                      : "glass text-slate-200"
                  )}
                >
                  {msg.id === "thinking" ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-sage-gold" />
                      <span className="text-sage-gold">{msg.content}</span>
                    </span>
                  ) : (
                    <>
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      {msg.story_id && (
                        <a
                          href={`/story/${msg.story_id}`}
                          className="mt-2 inline-flex items-center gap-1.5 text-sage-gold hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          View Full Story
                        </a>
                      )}
                    </>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {storyId && (
        <div className="border-t border-sage-border/30 px-4 py-3 text-center">
          <a
            href={`/story/${storyId}`}
            className="inline-flex items-center gap-2 rounded-full bg-sage-gold px-6 py-2.5 text-sm font-semibold text-sage-dark transition-transform hover:scale-105"
          >
            <ExternalLink className="h-4 w-4" />
            View Story
          </a>
        </div>
      )}

      <div className="border-t border-sage-border/30 p-4">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tell Sage what story to weave..."
            disabled={loading}
            className="flex-1 rounded-xl border border-sage-border/40 bg-sage-surface/60 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-sage-gold/50 disabled:opacity-50"
          />
          <button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage-gold text-sage-dark transition-all hover:bg-amber-400 disabled:opacity-40"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
