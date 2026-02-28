"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  Key,
  Zap,
  Shield,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { adminLogin, isAuthenticated, getStories, getProviders } from "@/lib/api";
import type { Story, ProviderConfig } from "@/lib/types";

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [secretKey, setSecretKey] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [stories, setStories] = useState<Story[]>([]);
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuthed(isAuthenticated());
  }, []);

  useEffect(() => {
    if (!authed) return;
    Promise.all([
      getStories().catch(() => []),
      getProviders().catch(() => []),
    ]).then(([s, p]) => {
      setStories(s);
      setProviders(p);
      setLoading(false);
    });
  }, [authed]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    try {
      await adminLogin(secretKey);
      setAuthed(true);
    } catch {
      setLoginError("Invalid secret key. Please try again.");
    } finally {
      setLoginLoading(false);
    }
  };

  if (!authed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-sage-dark px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass w-full max-w-sm rounded-2xl p-8"
        >
          <div className="mb-6 flex flex-col items-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sage-gold/10">
              <Shield className="h-7 w-7 text-sage-gold" />
            </div>
            <h1 className="text-xl font-bold text-white">Admin Access</h1>
            <p className="mt-1 text-sm text-slate-400">
              Enter your secret key to continue
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              value={secretKey}
              onChange={(e) => setSecretKey(e.target.value)}
              placeholder="Secret key"
              className="w-full rounded-xl border border-sage-border/40 bg-sage-surface/60 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-sage-gold/50"
            />
            {loginError && (
              <div className="flex items-center gap-2 text-sm text-red-400">
                <AlertCircle className="h-4 w-4" />
                {loginError}
              </div>
            )}
            <button
              type="submit"
              disabled={loginLoading || !secretKey.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sage-gold py-3 text-sm font-semibold text-sage-dark transition-all hover:bg-amber-400 disabled:opacity-50"
            >
              {loginLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Authenticate"
              )}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  const configuredProviders = providers.filter((p) => p.configured);
  const defaultProvider = providers.find((p) => p.is_default);

  const stats = [
    {
      label: "Total Stories",
      value: stories.length,
      icon: BookOpen,
      color: "text-blue-400",
    },
    {
      label: "Active Providers",
      value: configuredProviders.length,
      icon: Key,
      color: "text-emerald-400",
    },
    {
      label: "Default Provider",
      value: defaultProvider?.display_name || "None",
      icon: Zap,
      color: "text-sage-gold",
    },
  ];

  return (
    <div className="p-6 pb-24 lg:pb-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your Sage Meridian instance
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-sage-gold" />
        </div>
      ) : (
        <>
          <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {stats.map(({ label, value, icon: Icon, color }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="glass rounded-2xl p-6"
              >
                <div className="mb-3 flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl bg-sage-muted/30 ${color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-sm text-slate-400">{label}</span>
                </div>
                <p className="text-2xl font-bold text-white">{value}</p>
              </motion.div>
            ))}
          </div>

          <div className="glass rounded-2xl p-6">
            <h2 className="mb-4 text-lg font-semibold text-white">
              Recent Stories
            </h2>
            {stories.length === 0 ? (
              <p className="text-sm text-slate-400">No stories yet.</p>
            ) : (
              <div className="space-y-3">
                {stories.slice(0, 10).map((story) => (
                  <a
                    key={story.id}
                    href={`/story/${story.id}`}
                    className="flex items-center justify-between rounded-xl border border-sage-border/20 px-4 py-3 transition-colors hover:bg-sage-muted/20"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">
                        {story.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {new Date(story.created_at).toLocaleDateString()}
                        {story.provider && ` · ${story.provider}`}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        story.status === "complete"
                          ? "bg-emerald-500/10 text-emerald-400"
                          : story.status === "generating"
                            ? "bg-amber-500/10 text-amber-400"
                            : story.status === "error"
                              ? "bg-red-500/10 text-red-400"
                              : "bg-slate-500/10 text-slate-400"
                      }`}
                    >
                      {story.status}
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
