/**
 * A year of sample sales for a small coffee roaster, so the report has something to show.
 * Deterministic (seeded), so the sheet, the preview and the tests see the same numbers.
 */

var PRODUCTS = [
  ["Etiopia Sidamo 250 g", "Boabe", 185, 96], ["Columbia Huila 250 g", "Boabe", 165, 88],
  ["Brazilia Santos 1 kg", "Boabe", 520, 330], ["Espresso Blend 1 kg", "Boabe", 480, 290],
  ["Kenya AA 250 g", "Boabe", 210, 118], ["Drip bags (10 buc.)", "Drip", 120, 52],
  ["Filtru V60 + hârtii", "Accesorii", 390, 260], ["Râșniță manuală", "Accesorii", 890, 610],
];
var CITIES = ["Chișinău", "Chișinău", "Chișinău", "Bălți", "Orhei", "Cahul", "Ungheni"];

function sampleRows(endDate) {
  var seed = 42;
  var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  var rows = [];
  var end = new Date(endDate + "T12:00:00Z");
  var n = 1000;
  for (var back = 364; back >= 0; back--) {
    var day = new Date(end.getTime() - back * 864e5);
    var iso = day.toISOString().slice(0, 10);
    var month = day.getUTCMonth();
    var season = month >= 9 || month <= 1 ? 1.35 : 1; // more coffee in the cold months
    var growth = 0.75 + (364 - back) / 364 * 0.5;      // the shop grows through the year
    var orders = Math.round((2 + rnd() * 5) * season * growth);
    for (var o = 0; o < orders; o++) {
      var r = rnd();
      // Instagram took off in the last quarter; wholesale is fewer orders but bigger ones
      var igBoost = back < 90 ? 0.18 : 0;
      var channel = r < 0.42 ? "Site" : r < 0.62 + igBoost ? "Instagram" : r < 0.82 + igBoost / 2 ? "Magazin" : "Cafenele (en-gros)";
      var lines = channel === "Cafenele (en-gros)" ? 2 : 1 + Math.floor(rnd() * 2);
      var orderId = "A-" + n++;
      var city = channel === "Magazin" ? "Chișinău" : CITIES[Math.floor(rnd() * CITIES.length)];
      for (var l = 0; l < lines; l++) {
        var p = channel === "Cafenele (en-gros)" ? PRODUCTS[2 + Math.floor(rnd() * 2)] : PRODUCTS[Math.floor(rnd() * PRODUCTS.length)];
        var qty = channel === "Cafenele (en-gros)" ? 3 + Math.floor(rnd() * 6) : 1 + Math.floor(rnd() * 2);
        var price = channel === "Cafenele (en-gros)" ? Math.round(p[2] * 0.85) : p[2]; // wholesale discount
        rows.push({ date: iso, order: orderId, channel: channel, product: p[0], category: p[1], city: city, qty: qty, price: price, cost: p[3] });
      }
    }
  }
  return rows;
}

if (typeof module !== "undefined") module.exports = { sampleRows: sampleRows };
