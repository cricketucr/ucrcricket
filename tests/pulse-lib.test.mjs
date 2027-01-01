// Smoke tests for Pulse's pure helpers. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { ensurePulsePath } from "../lib/pulse/routing.ts";
import {
  buildRecurringEventTimes,
  formatRecurrenceLabel,
  getNextUpcomingEventId,
  isEventLockedAt,
} from "../lib/pulse/events.ts";

test("ensurePulsePath keeps pulse paths and rejects unsafe redirects", () => {
  assert.equal(ensurePulsePath("/pulse/groups/1"), "/pulse/groups/1");
  assert.equal(ensurePulsePath("/groups/1"), "/pulse/groups/1");
  assert.equal(ensurePulsePath("//evil.example"), "/pulse/dashboard");
  assert.equal(ensurePulsePath("https://evil.example"), "/pulse/dashboard");
  assert.equal(ensurePulsePath(null), "/pulse/dashboard");
  assert.equal(ensurePulsePath("/"), "/pulse/dashboard");
});

test("getNextUpcomingEventId picks the soonest future event", () => {
  const now = Date.parse("2026-01-10T12:00:00Z");
  const events = [
    { id: "past", event_at: "2026-01-09T12:00:00Z" },
    { id: "later", event_at: "2026-01-20T12:00:00Z" },
    { id: "soon", event_at: "2026-01-11T12:00:00Z" },
  ];
  assert.equal(getNextUpcomingEventId(events, now), "soon");
  assert.equal(getNextUpcomingEventId([events[0]], now), null);
  assert.equal(isEventLockedAt("2026-01-09T12:00:00Z", now), true);
  assert.equal(isEventLockedAt("2026-01-11T12:00:00Z", now), false);
});

const base = { interval: 1, weekdays: null, endType: "never", untilDate: null };

test("buildRecurringEventTimes expands daily and weekly series", () => {
  const first = "2026-03-02T18:00:00.000Z";
  assert.deepEqual(buildRecurringEventTimes(first, { ...base, frequency: "none" }), [first]);
  const daily = buildRecurringEventTimes(first, { ...base, frequency: "daily" }, 3);
  assert.equal(daily.length, 3);
  assert.equal(Date.parse(daily[1]) - Date.parse(daily[0]), 24 * 3600 * 1000);
  assert.equal(buildRecurringEventTimes(first, { ...base, frequency: "weekly" }).length, 52);
});

test("buildRecurringEventTimes respects custom weekdays", () => {
  const first = "2026-03-02T18:00:00.000Z";
  const times = buildRecurringEventTimes(first, { ...base, frequency: "weekly_custom", weekdays: [1, 3] }, 5);
  assert.equal(times.length, 5);
  assert.deepEqual(
    buildRecurringEventTimes(first, { ...base, frequency: "weekly_custom", weekdays: [] }),
    [],
  );
});

test("formatRecurrenceLabel", () => {
  assert.equal(formatRecurrenceLabel({ ...base, frequency: "none" }), null);
  const label = formatRecurrenceLabel({ ...base, frequency: "weekly_custom", weekdays: [3, 1] });
  assert.match(label, /Every week on Mon, Wed/);
});
