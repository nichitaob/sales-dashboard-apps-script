import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const load = (f) => {
  const mod = { exports: {} };
  new Function("module", readFileSync(new URL(`../apps-script/${f}`, import.meta.url), "utf8"))(mod);
  return mod.exports;
};
const { computeMetrics } = load("Metrics.gs");
const { sampleRows } = load("SampleData.gs");

const row = (date, order, channel, qty, price, cost, product = "Kenya AA 250 g") => ({ date, order, channel, product, category: "Boabe", city: "Chișinău", qty, price, cost });

test("month totals, margin, orders counted once per order, change vs last month", () => {
  const rows = [
    row("2026-10-10", "A1", "Site", 2, 100, 60),
    row("2026-11-03", "A2", "Site", 1, 200, 100),
    row("2026-11-04", "A3", "Instagram", 1, 100, 50),
    row("2026-11-04", "A3", "Instagram", 1, 100, 50, "Drip bags (10 buc.)"), // same order, second line
  ];
  const m = computeMetrics(rows, "2026-11-20");
  assert.equal(m.kpis.revenue, 400);
  assert.equal(m.kpis.orders, 2);
  assert.equal(m.kpis.avgOrder, 200);
  assert.equal(m.kpis.margin, 50);
  assert.equal(m.kpis.revenueChange, 100); // 400 vs 200
  assert.equal(m.byChannel[0].channel, "Site");
});

test("a channel with no sales last month has no percentage instead of Infinity", () => {
  const m = computeMetrics([row("2026-11-02", "A1", "Magazin", 1, 50, 20)], "2026-11-20");
  assert.equal(m.byChannel.find((c) => c.channel === "Magazin").change, null);
});

test("January compares with December of the year before", () => {
  const m = computeMetrics([row("2025-12-30", "A1", "Site", 1, 100, 50), row("2026-01-05", "A2", "Site", 1, 150, 50)], "2026-01-10");
  assert.equal(m.lastMonth, "2025-12");
  assert.equal(m.kpis.revenueChange, 50);
});

test("sample data is the same every run and insights only state what the numbers show", () => {
  const a = sampleRows("2026-11-29");
  assert.deepEqual(a.slice(0, 5), sampleRows("2026-11-29").slice(0, 5));
  const m = computeMetrics(a, "2026-11-29");
  assert.ok(m.insights.ro.length >= 2 && m.insights.en.length === m.insights.ro.length);
  assert.match(m.insights.ro[0], new RegExp(`${Math.abs(m.kpis.revenueChange)}%`));
  assert.match(m.insights.en[0], /than last month/);
});
