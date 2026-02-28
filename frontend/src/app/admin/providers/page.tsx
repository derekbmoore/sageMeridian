"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  ChevronUp,
  Check,
  Loader2,
  AlertCircle,
  Star,
} from "lucide-react";
import { getProviders, updateProvider, isAuthenticated } from "@/lib/api";
import type { ProviderConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

const providerMeta: Record<
  string,
  { color: string; description: string; fields?: { key: string; label: string; placeholder: string }[] }
> = {
  anthropic: {
    color: "from-orange-500 to-amber-600",
    description: "Claude models — excellent for nuanced storytelling",
  },
  openai: {
    color: "from-emerald-500 to-green-600",
    description: "GPT models — versatile and widely supported",
  },
  google_vertex: {
    color: "from-blue-500 to-indigo-600",
    description: "Gemini models — multimodal capabilities",
    fields: [
      { key: "project", label: "Project ID", placeholder: "my-gcp-project" },
      { key: "location", label: "Location", placeholder: "us-central1" },
    ],
  },
  azure_foundry: {
    color: "from-cyan-500 to-blue-600",
    description: "Azure AI Foundry — enterprise-grade deployment",
    fields: [
      { key: "endpoint", label: "Endpoint", placeholder: "https://your-resource.openai.azure.com" },
      { key: "deployment", label: "Deployment Name", placeholder: "gpt-4o" },
    ],
  },
};

export default function ProvidersPage() {
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [apiKeyInputs, setApiKeyInputs] = useState<Record<string, string>>({});
  const [configInputs, setConfigInputs] = useState<
    Record<string, Record<string, string>>
  >({});

  useEffect(() => {
    if (!isAuthenticated()) return;
    getProviders()
      .then(setProviders)
      .catch(() => setError("Failed to load providers"))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (name: string) => {
    setSaving(name);
    setError(null);
    setSuccess(null);
    try {
      const updated = await updateProvider(name, {
        api_key: apiKeyInputs[name] || undefined,
        additional_config: configInputs[name] || undefined,
      });
      setProviders((prev) =>
        prev.map((p) => (p.name === name ? updated : p))
      );
      setApiKeyInputs((prev) => ({ ...prev, [name]: "" }));
      setSuccess(name);
      setTimeout(() => setSuccess(null), 3000);
    } catch {
      setError(`Failed to update ${name}`);
    } finally {
      setSaving(null);
    }
  };

  const handleSetDefault = async (name: string) => {
    setSaving(name);
    try {
      await updateProvider(name, { is_default: true });
      setProviders((prev) =>
        prev.map((p) => ({
          ...p,
          is_default: p.name === name,
        }))
      );
    } catch {
      setError(`Failed to set ${name} as default`);
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-sage-gold" />
      </div>
    );
  }

  return (
    <div className="p-6 pb-24 lg:pb-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">API Providers</h1>
        <p className="mt-1 text-sm text-slate-400">
          Configure AI provider API keys and settings
        </p>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="space-y-4">
        {providers.map((provider, i) => {
          const meta = providerMeta[provider.name] || {
            color: "from-slate-500 to-slate-600",
            description: "",
          };
          const isExpanded = expanded === provider.name;

          return (
            <motion.div
              key={provider.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="glass overflow-hidden rounded-2xl"
            >
              <button
                onClick={() =>
                  setExpanded(isExpanded ? null : provider.name)
                }
                className="flex w-full items-center gap-4 px-6 py-5 text-left"
              >
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-bold text-white",
                    meta.color
                  )}
                >
                  {provider.display_name.charAt(0)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-white">
                      {provider.display_name}
                    </h3>
                    {provider.is_default && (
                      <span className="flex items-center gap-1 rounded-full bg-sage-gold/10 px-2 py-0.5 text-xs text-sage-gold">
                        <Star className="h-3 w-3" />
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-slate-400">
                    {meta.description}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "h-2.5 w-2.5 rounded-full",
                      provider.configured ? "bg-emerald-400" : "bg-slate-500"
                    )}
                  />
                  {isExpanded ? (
                    <ChevronUp className="h-5 w-5 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-slate-400" />
                  )}
                </div>
              </button>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-4 border-t border-sage-border/30 px-6 py-5">
                      {provider.api_key_masked && (
                        <div className="text-sm text-slate-400">
                          Current key:{" "}
                          <code className="rounded bg-sage-muted/40 px-2 py-0.5 text-slate-300">
                            {provider.api_key_masked}
                          </code>
                        </div>
                      )}

                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-slate-300">
                          API Key
                        </label>
                        <input
                          type="password"
                          value={apiKeyInputs[provider.name] || ""}
                          onChange={(e) =>
                            setApiKeyInputs((prev) => ({
                              ...prev,
                              [provider.name]: e.target.value,
                            }))
                          }
                          placeholder="Paste new API key..."
                          className="w-full rounded-xl border border-sage-border/40 bg-sage-surface/60 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sage-gold/50"
                        />
                      </div>

                      {meta.fields?.map((field) => (
                        <div key={field.key}>
                          <label className="mb-1.5 block text-sm font-medium text-slate-300">
                            {field.label}
                          </label>
                          <input
                            value={
                              configInputs[provider.name]?.[field.key] ||
                              provider.additional_config?.[field.key] ||
                              ""
                            }
                            onChange={(e) =>
                              setConfigInputs((prev) => ({
                                ...prev,
                                [provider.name]: {
                                  ...prev[provider.name],
                                  [field.key]: e.target.value,
                                },
                              }))
                            }
                            placeholder={field.placeholder}
                            className="w-full rounded-xl border border-sage-border/40 bg-sage-surface/60 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sage-gold/50"
                          />
                        </div>
                      ))}

                      <div className="flex items-center gap-3 pt-2">
                        <button
                          onClick={() => handleSave(provider.name)}
                          disabled={
                            saving === provider.name ||
                            (!apiKeyInputs[provider.name] &&
                              !configInputs[provider.name])
                          }
                          className="flex items-center gap-2 rounded-xl bg-sage-gold px-5 py-2.5 text-sm font-semibold text-sage-dark transition-all hover:bg-amber-400 disabled:opacity-40"
                        >
                          {saving === provider.name ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : success === provider.name ? (
                            <Check className="h-4 w-4" />
                          ) : null}
                          {success === provider.name ? "Saved" : "Save"}
                        </button>

                        {provider.configured && !provider.is_default && (
                          <button
                            onClick={() => handleSetDefault(provider.name)}
                            disabled={saving === provider.name}
                            className="flex items-center gap-2 rounded-xl border border-sage-border/40 px-5 py-2.5 text-sm text-slate-300 transition-colors hover:bg-sage-muted/30"
                          >
                            <Star className="h-4 w-4" />
                            Set as Default
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}

        {providers.length === 0 && (
          <div className="glass rounded-2xl px-8 py-16 text-center">
            <p className="text-slate-400">
              No providers configured. The backend may not be reachable.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
