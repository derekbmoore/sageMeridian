"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Send } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}

export default function VoiceInput({ onTranscript, disabled }: Props) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [supported, setSupported] = useState(true);
  const [fallbackText, setFallbackText] = useState("");
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    const SR =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;
    if (!SR) {
      setSupported(false);
      return;
    }
    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (e: SpeechRecognitionEvent) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
      }
      setTranscript(text);
    };

    recognition.onerror = () => {
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
  }, []);

  const toggleListening = useCallback(() => {
    if (!recognitionRef.current) return;
    if (listening) {
      recognitionRef.current.stop();
      setListening(false);
    } else {
      setTranscript("");
      recognitionRef.current.start();
      setListening(true);
    }
  }, [listening]);

  const submit = () => {
    const text = transcript.trim() || fallbackText.trim();
    if (text) {
      onTranscript(text);
      setTranscript("");
      setFallbackText("");
      if (listening && recognitionRef.current) {
        recognitionRef.current.stop();
        setListening(false);
      }
    }
  };

  if (!supported) {
    return (
      <div className="flex flex-col items-center gap-4 px-4 py-8">
        <MicOff className="h-12 w-12 text-slate-500" />
        <p className="text-center text-sm text-slate-400">
          Voice input is not supported in this browser. Type your request
          instead.
        </p>
        <div className="flex w-full max-w-md items-center gap-3">
          <input
            value={fallbackText}
            onChange={(e) => setFallbackText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Type your story request..."
            disabled={disabled}
            className="flex-1 rounded-xl border border-sage-border/40 bg-sage-surface/60 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-sage-gold/50"
          />
          <button
            onClick={submit}
            disabled={disabled || !fallbackText.trim()}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage-gold text-sage-dark disabled:opacity-40"
          >
            <Send className="h-5 w-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 px-4 py-8">
      <div className="relative">
        <AnimatePresence>
          {listening && (
            <>
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  initial={{ scale: 0.8, opacity: 0.6 }}
                  animate={{ scale: 2.5, opacity: 0 }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    delay: i * 0.5,
                    ease: "easeOut",
                  }}
                  className="absolute inset-0 rounded-full border-2 border-sage-gold/40"
                />
              ))}
            </>
          )}
        </AnimatePresence>

        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={toggleListening}
          disabled={disabled}
          className={cn(
            "relative z-10 flex h-24 w-24 items-center justify-center rounded-full transition-all duration-300",
            listening
              ? "bg-red-500/80 shadow-lg shadow-red-500/30"
              : "bg-sage-gold/20 hover:bg-sage-gold/30"
          )}
        >
          <Mic
            className={cn(
              "h-10 w-10 transition-colors",
              listening ? "text-white" : "text-sage-gold"
            )}
          />
        </motion.button>
      </div>

      <p className="text-sm text-slate-400">
        {listening ? "Listening... tap to stop" : "Tap to speak"}
      </p>

      {transcript && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="glass rounded-xl px-4 py-3">
            <p className="text-sm text-slate-300">{transcript}</p>
          </div>
          <button
            onClick={submit}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-sage-gold py-3 text-sm font-semibold text-sage-dark transition-transform hover:scale-[1.02]"
          >
            <Send className="h-4 w-4" />
            Send to Sage
          </button>
        </motion.div>
      )}
    </div>
  );
}
