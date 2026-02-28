"use client";

import { motion } from "framer-motion";
import { MessageCircle, Mic, Sparkles } from "lucide-react";
import type { InteractionMode } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  onSelect: (mode: InteractionMode) => void;
  selected?: InteractionMode;
}

const modes: {
  mode: InteractionMode;
  icon: React.ReactNode;
  label: string;
  description: string;
}[] = [
  {
    mode: "avatar",
    icon: <Sparkles className="h-7 w-7" />,
    label: "Avatar",
    description: "Talk face to face",
  },
  {
    mode: "voice",
    icon: <Mic className="h-7 w-7" />,
    label: "Voice",
    description: "Speak your story",
  },
  {
    mode: "chat",
    icon: <MessageCircle className="h-7 w-7" />,
    label: "Chat",
    description: "Type your request",
  },
];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1 } },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export default function InteractionSelector({ onSelect, selected }: Props) {
  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      {modes.map(({ mode, icon, label, description }) => {
        const active = selected === mode;
        return (
          <motion.button
            key={mode}
            variants={item}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onSelect(mode)}
            className={cn(
              "glass group relative flex flex-col items-center gap-3 rounded-2xl px-6 py-8 transition-all duration-300",
              "hover:border-sage-gold/50 hover:shadow-lg hover:shadow-sage-gold/10",
              active &&
                "animate-pulse-glow border-sage-gold/60 bg-sage-gold/10"
            )}
          >
            <div
              className={cn(
                "flex h-14 w-14 items-center justify-center rounded-full transition-colors duration-300",
                active
                  ? "bg-sage-gold text-sage-dark"
                  : "bg-sage-muted/50 text-sage-gold group-hover:bg-sage-gold/20"
              )}
            >
              {icon}
            </div>
            <h3 className="text-lg font-semibold text-white">{label}</h3>
            <p className="text-sm text-slate-400">{description}</p>
          </motion.button>
        );
      })}
    </motion.div>
  );
}
