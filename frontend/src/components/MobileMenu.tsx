"use client";

import { useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { X, Home, BookOpen, Shield, Radio } from "lucide-react";
import { isAuthenticated } from "@/lib/api";

interface Props {
  open: boolean;
  onClose: () => void;
}

const links = [
  { href: "/", label: "Home", icon: Home },
  { href: "/#stories", label: "Recent Stories", icon: BookOpen },
];

export default function MobileMenu({ open, onClose }: Props) {
  const authed = typeof window !== "undefined" && isAuthenticated();

  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />

          <motion.nav
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="glass-strong fixed inset-y-0 left-0 z-50 flex w-72 flex-col"
          >
            <div className="flex items-center justify-between border-b border-sage-border/30 px-5 py-4">
              <span className="bg-gradient-to-r from-sage-gold to-amber-300 bg-clip-text text-lg font-bold text-transparent">
                Sage Meridian
              </span>
              <button
                onClick={onClose}
                className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-sage-muted/40 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-4">
              {links.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={onClose}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-slate-300 transition-colors hover:bg-sage-muted/30 hover:text-white"
                >
                  <Icon className="h-5 w-5 text-sage-gold" />
                  <span className="font-medium">{label}</span>
                </Link>
              ))}

              {authed && (
                <Link
                  href="/admin"
                  onClick={onClose}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-slate-300 transition-colors hover:bg-sage-muted/30 hover:text-white"
                >
                  <Shield className="h-5 w-5 text-sage-gold" />
                  <span className="font-medium">Admin</span>
                </Link>
              )}
            </div>

            <div className="border-t border-sage-border/30 px-5 py-4">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Radio className="h-3.5 w-3.5 text-emerald-500" />
                <span>System Online</span>
              </div>
            </div>
          </motion.nav>
        </>
      )}
    </AnimatePresence>
  );
}
