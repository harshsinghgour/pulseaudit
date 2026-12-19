"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Plug,
  Server,
  X,
  XCircle,
} from "lucide-react";
import type { DataProviderId, ProviderCredentials } from "@/lib/analytics/types";

type LiveProviderChoice = Exclude<DataProviderId, "manual" | "csv_upload">;

interface EnvStatus {
  scrapecreators: boolean;
  apify: boolean;
  rapidapi: boolean;
  meta_graph: boolean;
}

interface SettingsDialogProps {
  open: boolean;
  credentials: ProviderCredentials;
  envStatus: EnvStatus;
  onClose: () => void;
  onSave: (next: ProviderCredentials) => void;
}

const PROVIDERS: Array<{
  id: LiveProviderChoice;
  title: string;
  badge: string;
  desc: string;
}> = [
  {
    id: "demo",
    title: "Built-in Demo Mode",
    badge: "Free · Instant",
    desc: "Explore 6 curated Instagram creators (clean nano to bot-inflated macro) with full follower samples.",
  },
  {
    id: "scrapecreators",
    title: "ScrapeCreators Instagram API",
    badge: "Live · Fastest",
    desc: "Single-request public Instagram profile + latest 12 posts with likes, comments & Reel views.",
  },
  {
    id: "apify",
    title: "Apify Instagram Profile Scraper",
    badge: "Live · Pay-as-you-go",
    desc: "Runs apify/instagram-profile-scraper synchronously via official Apify REST API.",
  },
  {
    id: "rapidapi",
    title: "RapidAPI Instagram Scraper",
    badge: "Live · Flexible Host",
    desc: "Connect any compatible RapidAPI Instagram scraper host (default: instagram-scraper-api2).",
  },
  {
    id: "meta_graph",
    title: "Official Meta Instagram Graph API",
    badge: "Official · Business Discovery",
    desc: "Queries Meta Graph API v21.0 business_discovery for public Business & Creator accounts.",
  },
];

export function SettingsDialog({
  open,
  credentials,
  envStatus,
  onClose,
  onSave,
}: SettingsDialogProps) {
  const uid = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<ProviderCredentials>(credentials);
  const [showSecrets, setShowSecrets] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs?: number;
  } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss when native closedby="any" isn't supported (dialog guide)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const handleNativeClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = "";
    onClose();
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/providers/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: draft.activeProvider,
          credentials: draft,
        }),
      });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.ok),
        message: data.ok ? data.message : data.error || "Connection test failed.",
        latencyMs: data.latencyMs,
      });
    } catch {
      setTestResult({
        ok: false,
        message: "Network error while contacting /api/providers/test.",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${uid}-dialog-title`}
      onClose={handleNativeClose}
      className="pulse-dialog"
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Plug className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h1 id={`${uid}-dialog-title`} className="text-lg font-extrabold text-slate-900">
              Instagram API Connectors
            </h1>
            <p className="text-xs text-slate-500">
              Connect a live provider or use Demo Mode + free Manual/CSV audits.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close API connectors dialog"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
        <div className="overflow-y-auto px-6 py-5 space-y-5 flex-1">
          <fieldset className="space-y-2.5">
            <legend className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Select Active Instagram Data Source
            </legend>
            {PROVIDERS.map((p, idx) => {
              const selected = draft.activeProvider === p.id;
              const serverConfigured =
                p.id !== "demo" && envStatus[p.id as keyof EnvStatus];
              return (
                <label
                  key={p.id}
                  htmlFor={`${uid}-prov-${p.id}`}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition ${
                    selected
                      ? "border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <input
                    id={`${uid}-prov-${p.id}`}
                    type="radio"
                    name="activeProvider"
                    value={p.id}
                    checked={selected}
                    autoFocus={idx === 0}
                    onChange={() => {
                      setDraft((prev) => ({ ...prev, activeProvider: p.id }));
                      setTestResult(null);
                    }}
                    className="mt-1 h-4 w-4 accent-indigo-600"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{p.title}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {p.badge}
                      </span>
                      {serverConfigured ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                          <Server className="h-3 w-3" aria-hidden="true" />
                          .env configured
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{p.desc}</p>
                  </div>
                </label>
              );
            })}
          </fieldset>

          {/* Provider-Specific Credential Inputs */}
          {draft.activeProvider !== "demo" ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Provider Credentials (saved locally in browser or via .env.local)
                </span>
                <button
                  type="button"
                  aria-pressed={showSecrets}
                  onClick={() => setShowSecrets((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {showSecrets ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Hide keys
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Show keys
                    </>
                  )}
                </button>
              </div>

              {draft.activeProvider === "scrapecreators" ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor={`${uid}-sc-key`}
                    className="block text-sm font-semibold text-slate-800"
                  >
                    ScrapeCreators API Key
                  </label>
                  <input
                    id={`${uid}-sc-key`}
                    name="scrapecreatorsApiKey"
                    type={showSecrets ? "text" : "password"}
                    value={draft.scrapecreatorsApiKey ?? ""}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        scrapecreatorsApiKey: e.target.value,
                      }))
                    }
                    placeholder={
                      envStatus.scrapecreators
                        ? "Using SCRAPECREATORS_API_KEY from .env (leave blank or override)"
                        : "Paste x-api-key from scrapecreators.com"
                    }
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900"
                  />
                </div>
              ) : null}

              {draft.activeProvider === "apify" ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor={`${uid}-apify-token`}
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Apify Personal API Token
                  </label>
                  <input
                    id={`${uid}-apify-token`}
                    name="apifyToken"
                    type={showSecrets ? "text" : "password"}
                    value={draft.apifyToken ?? ""}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, apifyToken: e.target.value }))
                    }
                    placeholder={
                      envStatus.apify
                        ? "Using APIFY_TOKEN from .env (leave blank or override)"
                        : "apify_api_..."
                    }
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900"
                  />
                </div>
              ) : null}

              {draft.activeProvider === "rapidapi" ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`${uid}-rapid-key`}
                      className="block text-sm font-semibold text-slate-800"
                    >
                      RapidAPI Key (x-rapidapi-key)
                    </label>
                    <input
                      id={`${uid}-rapid-key`}
                      name="rapidApiKey"
                      type={showSecrets ? "text" : "password"}
                      value={draft.rapidApiKey ?? ""}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, rapidApiKey: e.target.value }))
                      }
                      placeholder={
                        envStatus.rapidapi
                          ? "Using RAPIDAPI_KEY from .env (leave blank or override)"
                          : "Paste your RapidAPI key"
                      }
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`${uid}-rapid-host`}
                      className="block text-sm font-semibold text-slate-800"
                    >
                      RapidAPI Host (x-rapidapi-host)
                    </label>
                    <input
                      id={`${uid}-rapid-host`}
                      name="rapidApiHost"
                      type="text"
                      value={
                        draft.rapidApiHost ?? "instagram-scraper-api2.p.rapidapi.com"
                      }
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, rapidApiHost: e.target.value }))
                      }
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900"
                    />
                  </div>
                </div>
              ) : null}

              {draft.activeProvider === "meta_graph" ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`${uid}-meta-token`}
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Meta Graph API Access Token
                    </label>
                    <input
                      id={`${uid}-meta-token`}
                      name="metaAccessToken"
                      type={showSecrets ? "text" : "password"}
                      value={draft.metaAccessToken ?? ""}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          metaAccessToken: e.target.value,
                        }))
                      }
                      placeholder={
                        envStatus.meta_graph
                          ? "Using META_ACCESS_TOKEN from .env"
                          : "EAAG..."
                      }
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`${uid}-meta-igid`}
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Your Instagram Business Account ID
                    </label>
                    <input
                      id={`${uid}-meta-igid`}
                      name="metaIgUserId"
                      type="text"
                      inputMode="numeric"
                      value={draft.metaIgUserId ?? ""}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, metaIgUserId: e.target.value }))
                      }
                      placeholder="1784140..."
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900 tabular-nums"
                    />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {testResult ? (
            <div
              role="status"
              aria-live="polite"
              className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-medium ${
                testResult.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <p>{testResult.message}</p>
                {testResult.latencyMs !== undefined ? (
                  <p className="mt-0.5 opacity-75 tabular-nums">
                    Response time: {testResult.latencyMs}ms
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4 bg-slate-50/70">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 min-h-11 cursor-pointer"
          >
            {testing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plug className="h-4 w-4" aria-hidden="true" />
            )}
            Test Connection
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 min-h-11 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 min-h-11 cursor-pointer"
            >
              Save Connector Settings
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
