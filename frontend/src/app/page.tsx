"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, ArrowLeft } from "lucide-react";
import MobileMenu from "@/components/MobileMenu";
import InteractionSelector from "@/components/InteractionSelector";
import StoryCard from "@/components/StoryCard";
import ChatPanel from "@/components/ChatPanel";
import VoiceInput from "@/components/VoiceInput";
import AvatarMode from "@/components/AvatarMode";
import { getStories, createStory } from "@/lib/api";
import type { Story, InteractionMode } from "@/lib/types";

export default function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<InteractionMode | null>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [loadingStories, setLoadingStories] = useState(true);

  useEffect(() => {
    getStories()
      .then(setStories)
      .catch(() => {})
      .finally(() => setLoadingStories(false));
  }, []);

  const handleVoiceTranscript = useCallback(async (text: string) => {
    try {
      const { story } = await createStory({ topic: text, mode: "voice" });
      if (story.id) {
        window.location.href = `/story/${story.id}`;
      }
    } catch {
      /* handled in component */
    }
  }, []);

  if (mode) {
    return (
      <div className="flex h-dvh flex-col bg-sage-dark">
        <header className="glass-strong flex items-center gap-3 border-b border-sage-border/30 px-4 py-3">
          <button
            onClick={() => setMode(null)}
            className="flex items-center gap-2 rounded-lg p-2 text-slate-400 transition-colors hover:bg-sage-muted/30 hover:text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex-1 text-center">
            <span className="text-sm font-semibold text-sage-gold">
              {mode === "avatar"
                ? "Avatar Mode"
                : mode === "voice"
                  ? "Voice Mode"
                  : "Chat Mode"}
            </span>
          </div>
          <div className="w-9" />
        </header>

        <div className="flex-1 overflow-hidden">
          {mode === "chat" && <ChatPanel mode="chat" />}
          {mode === "voice" && (
            <div className="flex h-full flex-col">
              <div className="flex flex-1 items-center justify-center">
                <VoiceInput onTranscript={handleVoiceTranscript} />
              </div>
            </div>
          )}
          {mode === "avatar" && <AvatarMode />}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-sage-dark">
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />

      <header className="glass-strong sticky top-0 z-30 border-b border-sage-border/30">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <button
            onClick={() => setMenuOpen(true)}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-sage-muted/30 hover:text-white"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="bg-gradient-to-r from-sage-gold to-amber-300 bg-clip-text text-lg font-bold text-transparent">
            Sage Meridian
          </h1>
          <div className="w-9" />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20">
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="py-12 text-center sm:py-20"
        >
          <div className="mx-auto mb-6 h-20 w-20 rounded-full bg-gradient-to-br from-sage-gold via-amber-400 to-amber-600 opacity-90 animate-orb-breathe shadow-lg shadow-sage-gold/30 sm:h-24 sm:w-24" />
          <h2 className="mb-3 text-3xl font-bold text-white sm:text-4xl">
            What story shall I tell?
          </h2>
          <p className="mx-auto max-w-md text-base text-slate-400 sm:text-lg">
            I&apos;m Sage — an AI storyteller. Give me a spark and I&apos;ll
            weave a narrative with visuals, diagrams, and insight.
          </p>
        </motion.section>

        <section className="mb-16">
          <InteractionSelector onSelect={setMode} selected={mode ?? undefined} />
        </section>

        <section id="stories">
          <div className="mb-6 flex items-center justify-between">
            <h3 className="text-xl font-semibold text-white">
              Recent Stories
            </h3>
          </div>

          <AnimatePresence>
            {loadingStories ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="glass animate-pulse rounded-2xl"
                  >
                    <div className="aspect-[16/9] rounded-t-2xl bg-sage-muted/30" />
                    <div className="space-y-3 p-5">
                      <div className="h-5 w-3/4 rounded bg-sage-muted/30" />
                      <div className="h-4 w-full rounded bg-sage-muted/20" />
                      <div className="h-3 w-1/3 rounded bg-sage-muted/20" />
                    </div>
                  </div>
                ))}
              </div>
            ) : stories.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {stories.map((story, i) => (
                  <StoryCard key={story.id} story={story} index={i} />
                ))}
              </div>
            ) : (
              <div className="glass rounded-2xl px-8 py-16 text-center">
                <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-sage-gold/10 p-3">
                  <div className="h-full w-full rounded-full bg-sage-gold/20 animate-orb-breathe" />
                </div>
                <p className="text-slate-400">
                  No stories yet. Choose a mode above and tell Sage what to
                  create.
                </p>
              </div>
            )}
          </AnimatePresence>
        </section>
      </main>

      <footer className="border-t border-sage-border/20 py-6 text-center text-xs text-slate-500">
        Powered by{" "}
        <span className="font-medium text-sage-gold">Sage Meridian</span>
      </footer>
    </div>
  );
}
