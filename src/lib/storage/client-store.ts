"use client";

import type { AuditReport, ProviderCredentials } from "../analytics/types";

const HISTORY_KEY = "pulseaudit:v1:history";
const COMPARE_KEY = "pulseaudit:v1:compare";
const CREDS_KEY = "pulseaudit:v1:credentials";
const MAX_HISTORY_ITEMS = 40;

const DEFAULT_CREDENTIALS: ProviderCredentials = {
  activeProvider: "demo",
  scrapecreatorsApiKey: "",
  apifyToken: "",
  rapidApiKey: "",
  rapidApiHost: "instagram-scraper-api2.p.rapidapi.com",
  metaAccessToken: "",
  metaIgUserId: "",
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / privacy mode errors
  }
}

// Stored reports come from older app versions or hand-edited localStorage,
// so entries without a usable username are dropped instead of crashing
// the history/compare flows that key off profile.username.
function isUsableReport(item: unknown): item is AuditReport {
  if (typeof item !== "object" || item === null) return false;
  const profile = (item as { profile?: unknown }).profile;
  if (typeof profile !== "object" || profile === null) return false;
  const username = (profile as { username?: unknown }).username;
  return typeof username === "string" && username.length > 0;
}

export function loadSavedHistory(): AuditReport[] {
  const items = safeRead<unknown>(HISTORY_KEY, []);
  return Array.isArray(items) ? items.filter(isUsableReport) : [];
}

export function saveReportToHistory(report: AuditReport): AuditReport[] {
  const current = loadSavedHistory();
  const filtered = current.filter(
    (item) =>
      item.profile.username.toLowerCase() !==
      report.profile.username.toLowerCase()
  );
  const updated = [report, ...filtered].slice(0, MAX_HISTORY_ITEMS);
  safeWrite(HISTORY_KEY, updated);
  return updated;
}

export function removeReportFromHistory(username: string): AuditReport[] {
  const updated = loadSavedHistory().filter(
    (item) => item.profile.username.toLowerCase() !== username.toLowerCase()
  );
  safeWrite(HISTORY_KEY, updated);
  return updated;
}

export function clearAllHistory(): AuditReport[] {
  safeWrite(HISTORY_KEY, []);
  return [];
}

export function loadCompareReports(): AuditReport[] {
  const items = safeRead<unknown>(COMPARE_KEY, []);
  return Array.isArray(items) ? items.filter(isUsableReport).slice(0, 4) : [];
}

export function saveCompareReports(reports: AuditReport[]): AuditReport[] {
  const trimmed = reports.slice(0, 4);
  safeWrite(COMPARE_KEY, trimmed);
  return trimmed;
}

export function loadCredentials(
  serverDefaultProvider: ProviderCredentials["activeProvider"] = "demo"
): ProviderCredentials {
  const saved = safeRead<Partial<ProviderCredentials> | null>(CREDS_KEY, null);
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    return { ...DEFAULT_CREDENTIALS, activeProvider: serverDefaultProvider };
  }
  // If user previously left Demo Mode default and server now has a live key configured, upgrade automatically
  const upgradedProvider =
    saved.activeProvider === "demo" && serverDefaultProvider !== "demo"
      ? serverDefaultProvider
      : saved.activeProvider ?? serverDefaultProvider;
  return { ...DEFAULT_CREDENTIALS, ...saved, activeProvider: upgradedProvider };
}

export function saveCredentials(creds: ProviderCredentials): ProviderCredentials {
  safeWrite(CREDS_KEY, creds);
  return creds;
}
