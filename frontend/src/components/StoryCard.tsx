"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { Calendar } from "lucide-react";
import type { Story } from "@/lib/types";
import { formatDate, truncate } from "@/lib/utils";

interface Props {
  story: Story;
  index?: number;
}

export default function StoryCard({ story, index = 0 }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.08 }}
    >
      <Link href={`/story/${story.id}`} className="group block">
        <div className="glass overflow-hidden rounded-2xl transition-all duration-300 hover:border-sage-gold/40 hover:shadow-lg hover:shadow-sage-gold/5">
          {story.hero_image_url ? (
            <div className="relative aspect-[16/9] overflow-hidden">
              <Image
                src={story.hero_image_url}
                alt={story.title}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-sage-dark/80 to-transparent" />
            </div>
          ) : (
            <div className="relative aspect-[16/9] bg-gradient-to-br from-sage-gold/20 via-sage-surface to-sage-muted/30">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="h-16 w-16 rounded-full bg-sage-gold/20 animate-orb-breathe" />
              </div>
            </div>
          )}

          <div className="p-5">
            <h3 className="mb-2 text-lg font-semibold text-white transition-colors group-hover:text-sage-gold">
              {story.title}
            </h3>
            {story.excerpt && (
              <p className="mb-3 text-sm leading-relaxed text-slate-400">
                {truncate(story.excerpt, 120)}
              </p>
            )}
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              <span>{formatDate(story.created_at)}</span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
