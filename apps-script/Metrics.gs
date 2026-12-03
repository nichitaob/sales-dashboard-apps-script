/**
 * Sales metrics, pure functions. Used by the sheet report and the web dashboard in Apps Script,
 * and loaded by the local preview and the tests in Node (no Apps Script services in this file).
 *
 * A row: { date: "2026-11-03", order: "A-1042", channel: "Site", product: "Etiopia Sidamo 250 g",
 *          category: "Boabe", city: "Chișinău", qty: 2, price: 185, cost: 96 }
 */

var CHANNELS = ["Site", "Instagram", "Cafenele (en-gros)", "Magazin"];

function monthKey(date) {
  return String(date).slice(0, 7);
}

function sumBy(rows, keyFn) {
  var out = {};
  rows.forEach(function (r) {
    var k = keyFn(r);
    if (!out[k]) out[k] = { revenue: 0, profit: 0, qty: 0, orders: {} };
    out[k].revenue += r.qty * r.price;
    out[k].profit += r.qty * (r.price - r.cost);
    out[k].qty += r.qty;
    out[k].orders[r.order] = true;
  });
  Object.keys(out).forEach(function (k) {
    out[k].orders = Object.keys(out[k].orders).length;
  });
  return out;
}

function pct(now, before) {
  return before ? Math.round(((now - before) / before) * 100) : null;
}

/** Everything the dashboard shows, for the month that contains `today` compared with the month before. */
function computeMetrics(rows, today) {
  var thisMonth = monthKey(today);
  var d = new Date(thisMonth + "-01T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() - 1);
  var lastMonth = d.toISOString().slice(0, 7);

  var cur = rows.filter(function (r) { return monthKey(r.date) === thisMonth; });
  var prev = rows.filter(function (r) { return monthKey(r.date) === lastMonth; });
  var total = function (rs) { return sumBy(rs, function () { return "all"; }).all || { revenue: 0, profit: 0, qty: 0, orders: 0 }; };
  var c = total(cur);
  var p = total(prev);

  var months = sumBy(rows, function (r) { return monthKey(r.date); });
  var byMonth = Object.keys(months).sort().slice(-12).map(function (m) {
    return { month: m, revenue: months[m].revenue, profit: months[m].profit };
  });

  var chCur = sumBy(cur, function (r) { return r.channel; });
  var chPrev = sumBy(prev, function (r) { return r.channel; });
  var byChannel = CHANNELS.map(function (ch) {
    var now = chCur[ch] ? chCur[ch].revenue : 0;
    var before = chPrev[ch] ? chPrev[ch].revenue : 0;
    return { channel: ch, revenue: now, change: pct(now, before) };
  }).sort(function (a, b) { return b.revenue - a.revenue; });

  var prods = sumBy(cur, function (r) { return r.product; });
  var topProducts = Object.keys(prods).map(function (k) {
    return { product: k, revenue: prods[k].revenue, qty: prods[k].qty, margin: Math.round((prods[k].profit / prods[k].revenue) * 100) };
  }).sort(function (a, b) { return b.revenue - a.revenue; }).slice(0, 6);

  var cities = sumBy(cur, function (r) { return r.city; });
  var byCity = Object.keys(cities).map(function (k) { return { city: k, revenue: cities[k].revenue }; })
    .sort(function (a, b) { return b.revenue - a.revenue; });

  var kpis = {
    revenue: c.revenue, revenueChange: pct(c.revenue, p.revenue),
    profit: c.profit, margin: c.revenue ? Math.round((c.profit / c.revenue) * 100) : 0,
    orders: c.orders, ordersChange: pct(c.orders, p.orders),
    avgOrder: c.orders ? Math.round(c.revenue / c.orders) : 0, avgOrderChange: pct(c.orders ? c.revenue / c.orders : 0, p.orders ? p.revenue / p.orders : 0),
  };

  return {
    month: thisMonth, lastMonth: lastMonth, kpis: kpis, byMonth: byMonth, byChannel: byChannel,
    topProducts: topProducts, byCity: byCity, insights: { ro: insights(kpis, byChannel, topProducts, "ro"), en: insights(kpis, byChannel, topProducts, "en") },
  };
}

/** Channel names as the shop writes them in the sheet, and their English labels. */
var CHANNEL_EN = { "Site": "Website", "Instagram": "Instagram", "Cafenele (en-gros)": "Cafés (wholesale)", "Magazin": "Shop" };

function channelName(ch, lang) {
  return lang === "en" ? (CHANNEL_EN[ch] || ch) : ch;
}

/** Two or three sentences a manager would actually read. Only facts from the numbers above. */
function insights(k, channels, products, lang) {
  var en = lang === "en";
  var out = [];
  if (k.revenueChange !== null) {
    var up = k.revenueChange >= 0;
    var n = Math.abs(k.revenueChange);
    out.push(en
      ? "Sales are " + n + "% " + (up ? "higher" : "lower") + " than last month."
      : "Vânzările sunt cu " + n + "% " + (up ? "mai mari" : "mai mici") + " decât luna trecută.");
  }
  var movers = channels.filter(function (c) { return c.change !== null; }).sort(function (a, b) { return b.change - a.change; });
  if (movers.length > 1) {
    var best = movers[0], worst = movers[movers.length - 1];
    var sign = function (v) { return (v > 0 ? "+" : "") + v + "%"; };
    out.push(en
      ? channelName(best.channel, lang) + " grew the most (" + sign(best.change) + "), " + channelName(worst.channel, lang) + " the least (" + sign(worst.change) + ")."
      : best.channel + " a crescut cel mai mult (" + sign(best.change) + "), " + worst.channel + " cel mai puțin (" + sign(worst.change) + ").");
  }
  var lowMargin = products.filter(function (p) { return p.margin < 35; })[0];
  if (lowMargin) {
    out.push(en
      ? lowMargin.product + " sells well but has the lowest margin (" + lowMargin.margin + "%): worth reviewing its price."
      : lowMargin.product + " se vinde bine, dar are marja cea mai mică (" + lowMargin.margin + "%): merită revăzut prețul.");
  }
  return out;
}

/** Labels for the sheet report, the web dashboard and the e-mail. */
var LABELS = {
  ro: {
    title: "Vânzări", month: "Luna", sales: "Vânzări", profit: "Profit brut", orders: "Comenzi", avgOrder: "Bon mediu",
    margin: "marja", vsLast: "față de luna trecută", byMonth: "Pe luni", byMonthChart: "Vânzări și profit pe luni",
    channels: "Canale, luna asta", channel: "Canal", product: "Produs", products: "Produsele lunii", pcs: "Buc.", marginCol: "Marja",
    cities: "Orașe", period: "Luna {m} (până azi), comparată cu {p}", short: "Pe scurt", tooFew: "Prea puține date pentru concluzii.",
    months: ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "noi", "dec"], switchTo: "EN", locale: "ro-RO",
  },
  en: {
    title: "Sales", month: "Month", sales: "Sales", profit: "Gross profit", orders: "Orders", avgOrder: "Average order",
    margin: "margin", vsLast: "vs last month", byMonth: "By month", byMonthChart: "Sales and profit by month",
    channels: "Channels, this month", channel: "Channel", product: "Product", products: "Top products this month", pcs: "Qty", marginCol: "Margin",
    cities: "Cities", period: "{m} (to date), compared with {p}", short: "In short", tooFew: "Not enough data for findings yet.",
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], switchTo: "RO", locale: "en-GB",
  },
};

if (typeof module !== "undefined") module.exports = { computeMetrics: computeMetrics, CHANNELS: CHANNELS, LABELS: LABELS, channelName: channelName };
