import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  clearAllHistory,
  loadCompareReports,
  loadCredentials,
  loadSavedHistory,
  removeReportFromHistory,
  saveReportToHistory,
} from "../src/lib/storage/client-store.ts";
import type { AuditReport } from "../src/lib/analytics/types.ts";

// Minimal in-memory localStorage so the store can run under Node.
const backing = new Map<string, string>();
(globalThis as { window?: unknown }).window = {
  localStorage: {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => backing.set(key, value),
  },
};

function report(username: string): AuditReport {
  return { profile: { username } } as unknown as AuditReport;
}

beforeEach(() => backing.clear());

test("history round-trips and dedupes by username, case-insensitively", () => {
  saveReportToHistory(report("Priya.Travels"));
  saveReportToHistory(report("arjun.codes"));
  const updated = saveReportToHistory(report("priya.travels"));
  assert.deepEqual(
    updated.map((item) => item.profile.username),
    ["priya.travels", "arjun.codes"],
  );
  assert.equal(loadSavedHistory().length, 2);
});

test("malformed stored history entries are dropped, not crashed on", () => {
  backing.set(
    "pulseaudit:v1:history",
    JSON.stringify([
      report("good.handle"),
      { profile: {} },
      { nope: true },
      null,
      "junk",
      { profile: { username: "" } },
    ]),
  );
  assert.deepEqual(
    loadSavedHistory().map((item) => item.profile.username),
    ["good.handle"],
  );
  // Save/remove key off profile.username - they must survive the bad rows.
  assert.equal(saveReportToHistory(report("new.handle")).length, 2);
  assert.deepEqual(
    removeReportFromHistory("GOOD.HANDLE").map(
      (item) => item.profile.username,
    ),
    ["new.handle"],
  );
});

test("non-array or corrupt stored values fall back to empty", () => {
  backing.set("pulseaudit:v1:history", JSON.stringify({ not: "a list" }));
  assert.deepEqual(loadSavedHistory(), []);
  backing.set("pulseaudit:v1:history", "{broken json");
  assert.deepEqual(loadSavedHistory(), []);
  backing.set("pulseaudit:v1:compare", JSON.stringify([report("a.b"), 42]));
  assert.deepEqual(
    loadCompareReports().map((item) => item.profile.username),
    ["a.b"],
  );
});

test("clearAllHistory empties the stored list", () => {
  saveReportToHistory(report("some.one"));
  assert.deepEqual(clearAllHistory(), []);
  assert.deepEqual(loadSavedHistory(), []);
});

test("credentials ignore malformed stored values and keep defaults", () => {
  backing.set("pulseaudit:v1:credentials", JSON.stringify("oops"));
  const creds = loadCredentials();
  assert.equal(creds.activeProvider, "demo");
  assert.equal(creds.rapidApiHost, "instagram-scraper-api2.p.rapidapi.com");

  backing.set(
    "pulseaudit:v1:credentials",
    JSON.stringify({ activeProvider: "demo", apifyToken: "saved-token" }),
  );
  const upgraded = loadCredentials("apify");
  assert.equal(upgraded.activeProvider, "apify");
  assert.equal(upgraded.apifyToken, "saved-token");
});
