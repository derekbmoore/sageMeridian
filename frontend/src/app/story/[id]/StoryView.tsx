"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Share2,
  Check,
  Loader2,
  AlertCircle,
} from "lucide-react";
import DiagramViewer from "@/components/DiagramViewer";
import { getShareData } from "@/lib/api";
import type { ShareData } from "@/lib/types";

interface Props {
  id: string;
}

export default function StoryView({ id }: Props) {
  const [data, setData] = useState<ShareData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    getShareData(id)
      .then(setData)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [id]);

  const handleShare = async () => {
    const url = data?.share_url || window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: data?.story.title || "Sage Meridian Story",
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-sage-dark">
        <Loader2 className="h-8 w-8 animate-spin text-sage-gold" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-sage-dark px-4">
        <AlertCircle className="h-12 w-12 text-red-400" />
        <h1 className="text-xl font-semibold text-white">Story Not Found</h1>
        <p className="text-sm text-slate-400">
          This story may have been removed or doesn&apos;t exist.
        </p>
        <Link
          href="/"
          className="mt-4 rounded-full bg-sage-gold px-6 py-2.5 text-sm font-semibold text-sage-dark transition-transform hover:scale-105"
        >
          Go Home
        </Link>
      </div>
    );
  }

  const { story } = data;

  return (
    <div className="min-h-dvh bg-sage-dark">
      {story.hero_image_url && (
        <div className="relative h-56 w-full sm:h-72 md:h-96">
          <Image
            src={story.hero_image_url}
            alt={story.title}
            fill
            priority
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-sage-dark/40 via-transparent to-sage-dark" />
        </div>
      )}

      <header
        className={`sticky top-0 z-30 ${story.hero_image_url ? "" : "border-b border-sage-border/30"}`}
      >
        <div className="glass-strong mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg p-2 text-slate-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="hidden text-sm sm:inline">Back</span>
          </Link>
          <button
            onClick={handleShare}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-sage-muted/30 hover:text-white"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-400" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
            {copied ? "Copied" : "Share"}
          </button>
        </div>
      </header>

      <motion.article
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mx-auto max-w-3xl px-4 pb-20 pt-8"
      >
        <h1 className="mb-6 font-serif text-3xl font-bold leading-tight text-white sm:text-4xl md:text-5xl">
          {story.title}
        </h1>

        {story.excerpt && (
          <p className="mb-8 text-lg leading-relaxed text-sage-gold/80 sm:text-xl">
            {story.excerpt}
          </p>
        )}

        <div className="prose-invert prose prose-slate max-w-none">
          {story.content.split("\n\n").map((paragraph, i) => {
            if (paragraph.startsWith("# ")) {
              return (
                <h2
                  key={i}
                  className="mb-4 mt-10 text-2xl font-bold text-white"
                >
                  {paragraph.slice(2)}
                </h2>
              );
            }
            if (paragraph.startsWith("## ")) {
              return (
                <h3
                  key={i}
                  className="mb-3 mt-8 text-xl font-semibold text-white"
                >
                  {paragraph.slice(3)}
                </h3>
              );
            }
            return (
              <p
                key={i}
                className="mb-4 text-base leading-relaxed text-slate-300 sm:text-lg"
              >
                {paragraph}
              </p>
            );
          })}
        </div>

        {(story.diagram_json || story.diagram_svg_url) && (
          <section className="mt-12">
            <h2 className="mb-4 text-xl font-semibold text-white">
              Story Diagram
            </h2>
            <DiagramViewer
              schema={story.diagram_json}
              svgUrl={story.diagram_svg_url}
            />
          </section>
        )}

        <footer className="mt-16 border-t border-sage-border/30 pt-8 text-center">
          <div className="mx-auto mb-3 h-10 w-10 rounded-full bg-gradient-to-br from-sage-gold to-amber-600 opacity-80 animate-orb-breathe" />
          <p className="text-sm text-slate-500">
            Told by{" "}
            <span className="font-medium text-sage-gold">Sage Meridian</span>
          </p>
        </footer>
      </motion.article>
    </div>
  );
}
