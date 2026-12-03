/**
 * Sales report for Google Sheets.
 * Sheet "Vânzări" holds the raw rows (one per product line of an order); this script builds
 * the "Raport" sheet with summary tables and native charts, serves a web dashboard,
 * and can e-mail the summary every Monday morning.
 */

var SALES = "Vânzări";
var REPORT = "Raport";
var HEADER = ["Data", "Comanda", "Canal", "Produs", "Categorie", "Oraș", "Cantitate", "Preț", "Cost"];

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Raport")
    .addItem("Actualizează raportul", "buildReport")
    .addItem("Deschide dashboard-ul", "showDashboardLink")
    .addSeparator()
    .addItem("Pune date de probă", "fillSampleData")
    .addItem("Trimite-mi raportul pe e-mail acum", "emailReport")
    .addItem("Trimite-l în fiecare luni la 9", "scheduleWeekly")
    .addSeparator()
    .addItem("Limba raportului: RO / EN", "switchLanguage")
    .addToUi();
}

function readRows() {
  var sheet = SpreadsheetApp.getActive().getSheetByName(SALES);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var tz = Session.getScriptTimeZone();
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADER.length).getValues()
    .filter(function (r) { return r[0] && r[6]; })
    .map(function (r) {
      return {
        date: r[0] instanceof Date ? Utilities.formatDate(r[0], tz, "yyyy-MM-dd") : String(r[0]).slice(0, 10),
        order: String(r[1]), channel: String(r[2]), product: String(r[3]), category: String(r[4]), city: String(r[5]),
        qty: Number(r[6]), price: Number(r[7]), cost: Number(r[8]),
      };
    });
}

function today() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
}

function fillSampleData() {
  var ss = SpreadsheetApp.getActive();
  var sheet = ss.getSheetByName(SALES) || ss.insertSheet(SALES);
  sheet.clear();
  var rows = sampleRows(today()).map(function (r) {
    return [r.date, r.order, r.channel, r.product, r.category, r.city, r.qty, r.price, r.cost];
  });
  sheet.getRange(1, 1, 1, HEADER.length).setValues([HEADER]).setFontWeight("bold");
  sheet.getRange(2, 1, rows.length, HEADER.length).setValues(rows);
  sheet.setFrozenRows(1);
  sheet.getRange(2, 8, rows.length, 2).setNumberFormat("#,##0 \"lei\"");
  buildReport();
}

function buildReport() {
  var m = computeMetrics(readRows(), today());
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(REPORT) || ss.insertSheet(REPORT, 0);
  sh.clear();
  sh.getCharts().forEach(function (c) { sh.removeChart(c); });

  var lang = getLang();
  var L = LABELS[lang];
  var k = m.kpis;
  var change = function (v) { return v === null ? "" : (v > 0 ? "+" : "") + v + "% " + L.vsLast; };
  var kpiRows = [
    [L.month + " " + m.month, "", ""],
    [L.sales, k.revenue, change(k.revenueChange)],
    [L.profit, k.profit, L.margin + " " + k.margin + "%"],
    [L.orders, k.orders, change(k.ordersChange)],
    [L.avgOrder, k.avgOrder, change(k.avgOrderChange)],
  ];
  sh.getRange(1, 1, kpiRows.length, 3).setValues(kpiRows);
  sh.getRange("A1").setFontSize(14).setFontWeight("bold");
  sh.getRange("B2:B5").setNumberFormat("#,##0 \"lei\"").setFontWeight("bold");
  sh.getRange("B4").setNumberFormat("0");

  var monthRows = [[L.month, L.sales, L.profit]].concat(m.byMonth.map(function (x) { return [x.month, x.revenue, x.profit]; }));
  sh.getRange(8, 1, monthRows.length, 3).setValues(monthRows);
  var chRows = [[L.channel, L.sales]].concat(m.byChannel.map(function (x) { return [channelName(x.channel, lang), x.revenue]; }));
  sh.getRange(8, 5, chRows.length, 2).setValues(chRows);
  var prodRows = [[L.product, L.sales, L.pcs, L.marginCol + " %"]].concat(m.topProducts.map(function (x) { return [x.product, x.revenue, x.qty, x.margin]; }));
  sh.getRange(8, 8, prodRows.length, 4).setValues(prodRows);
  [sh.getRange(8, 1, 1, 3), sh.getRange(8, 5, 1, 2), sh.getRange(8, 8, 1, 4)].forEach(function (r) { r.setFontWeight("bold").setBackground("#f1efe9"); });
  sh.getRange(9, 2, monthRows.length, 2).setNumberFormat("#,##0");
  sh.getRange(9, 6, chRows.length, 1).setNumberFormat("#,##0");
  sh.getRange(9, 9, prodRows.length, 1).setNumberFormat("#,##0");

  sh.getRange(1, 5, m.insights[lang].length || 1, 1).setValues((m.insights[lang].length ? m.insights[lang] : [L.tooFew]).map(function (s) { return [s]; }))
    .setWrap(false).setFontStyle("italic");

  sh.insertChart(sh.newChart().setChartType(Charts.ChartType.COLUMN)
    .addRange(sh.getRange(8, 1, monthRows.length, 3)).setPosition(8 + monthRows.length + 2, 1, 0, 0)
    .setOption("title", L.byMonthChart).setOption("legend", { position: "bottom" })
    .setOption("colors", ["#1f5c4a", "#c9a227"]).setOption("width", 640).setOption("height", 320).build());
  sh.insertChart(sh.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(sh.getRange(8, 5, chRows.length, 2)).setPosition(8 + monthRows.length + 2, 8, 0, 0)
    .setOption("title", L.channels).setOption("legend", { position: "none" })
    .setOption("colors", ["#1f5c4a"]).setOption("width", 480).setOption("height", 320).build());
  sh.autoResizeColumns(1, 11);
}

// ---- web dashboard ----

/** Report language for this user: "ro" or "en", switched from the menu. */
function getLang() {
  return PropertiesService.getUserProperties().getProperty("lang") || "ro";
}

function switchLanguage() {
  PropertiesService.getUserProperties().setProperty("lang", getLang() === "ro" ? "en" : "ro");
  buildReport();
}

function doGet() {
  var t = HtmlService.createTemplateFromFile("Dashboard");
  t.data = JSON.stringify(computeMetrics(readRows(), today()));
  t.labels = JSON.stringify(LABELS);
  t.channels = JSON.stringify(CHANNEL_EN);
  t.lang = JSON.stringify(getLang());
  return t.evaluate().setTitle("Vânzări").addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function showDashboardLink() {
  var url = ScriptApp.getService().getUrl();
  var html = url
    ? '<p><a href="' + url + '" target="_blank">Deschide dashboard-ul</a></p>'
    : "<p>Întâi: Implementare → Implementare nouă → Aplicație web.</p>";
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(320).setHeight(90), "Dashboard");
}

// ---- e-mail ----

function emailReport() {
  var m = computeMetrics(readRows(), today());
  var lang = getLang();
  var L = LABELS[lang];
  var k = m.kpis;
  var fmt = function (n) { return Utilities.formatString("%,d", n).replace(/,/g, " ") + " lei"; };
  var body = "<h2>" + L.title + ", " + m.month + "</h2>" +
    "<p>" + L.sales + ": <b>" + fmt(k.revenue) + "</b> · " + L.orders + ": " + k.orders + " · " + L.avgOrder + ": " + fmt(k.avgOrder) + " · " + L.margin + " " + k.margin + "%</p>" +
    "<ul>" + m.insights[lang].map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ul>" +
    '<p><a href="' + SpreadsheetApp.getActive().getUrl() + '">' + (lang === "en" ? "Open the sheet" : "Deschide tabelul") + "</a></p>";
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: L.title + " " + m.month, htmlBody: body });
}

function scheduleWeekly() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "emailReport") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("emailReport").timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(9).create();
  SpreadsheetApp.getActive().toast("Raportul vine în fiecare luni la 9:00.");
}
