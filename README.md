# Sales dashboard in Google Sheets

**Live demo:** https://nichitaob.github.io/sales-dashboard-apps-script/ (web dashboard with sample data)

Sales report for a small coffee roaster that lives entirely in its Google Sheet: a "Raport" tab with summary
tables and native charts, a web dashboard served by Apps Script, and a weekly e-mail with the numbers and
two or three plain-language findings.

The sample data ("Pune date de probă") has realistic seasonality, growth and a wholesale channel.

![Web dashboard](docs/dashboard-en.png)

## What it does

- Reads the raw sales tab (one row per product line: date, order, channel, product, city, quantity, price, cost).
- **Raport** tab: this month's sales, gross profit, margin, orders and average order with the change against
  last month; sales and profit by month; channels; top products; two native Sheets charts. Rebuilt from the
  "Raport → Actualizează raportul" menu.
- **Web dashboard** (`doGet`, HtmlService): the same numbers as a page for the owner's phone, charts drawn in
  SVG, no external libraries.
- **Findings** written from the numbers only: the month's change, which channel grew most and least, and the
  best-selling product with a low margin ("worth reviewing the price").
- **English or Romanian**: the dashboard has a language switch; the sheet report and the e-mail follow "Raport → Limba raportului".
- **E-mail** with the summary on demand or every Monday at 9:00 (time-driven trigger, set from the menu).

All calculations are in `Metrics.gs` as pure functions, so they run the same in Apps Script, in the local
preview and in the tests. Orders are counted once even when they have several lines, months roll over the
year correctly, and a channel with no sales last month shows no percentage instead of infinity.

## Install in a sheet

1. New Google Sheet → Extensions → Apps Script.
2. Create the files from `apps-script/` (`Code.gs`, `Metrics.gs`, `SampleData.gs`, `Dashboard.html`) and
   paste `appsscript.json` (Project settings → show the manifest). Or push the folder with `clasp`.
3. Reload the sheet: a **Raport** menu appears. "Pune date de probă" fills a year of sample sales.
4. For the web dashboard: Deploy → New deployment → Web app.

The same sheet connects to **Looker Studio** (data source: Google Sheets → tab "Vânzări") for a shareable report.

## Local preview and tests

```
npm run preview      # preview/dashboard.html with the sample data, no Google account needed (add a date and ro/en: node preview/preview.mjs 2026-11-29 ro)
npm test             # metrics
```
