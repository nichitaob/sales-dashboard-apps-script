// Renders the Apps Script dashboard locally with the sample data, without a Google account:
//   node preview/preview.mjs  ->  preview/dashboard.html
import { readFileSync, writeFileSync } from "node:fs";

const load = (f) => {
  // .gs files are plain JavaScript that also export themselves when `module` exists
  const mod = { exports: {} };
  new Function("module", readFileSync(new URL(`../apps-script/${f}`, import.meta.url), "utf8"))(mod);
  return mod.exports;
};
const { computeMetrics, LABELS } = load("Metrics.gs");
const metricsSrc = readFileSync(new URL("../apps-script/Metrics.gs", import.meta.url), "utf8");
const CHANNEL_EN = new Function(metricsSrc + "; return CHANNEL_EN;")();
const { sampleRows } = load("SampleData.gs");
const today = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const metrics = computeMetrics(sampleRows(today), today);
const html = readFileSync(new URL("../apps-script/Dashboard.html", import.meta.url), "utf8").replace("<?!= data ?>", JSON.stringify(metrics)).replace("<?!= labels ?>", JSON.stringify(LABELS)).replace("<?!= channels ?>", JSON.stringify(CHANNEL_EN)).replace("<?!= lang ?>", JSON.stringify(process.argv[3] ?? "en"));
writeFileSync(new URL("dashboard.html", import.meta.url), html);
console.log(`preview/dashboard.html for ${today}: ${metrics.kpis.orders} orders this month`);
