/* touseefmurtaza.com cookieless analytics beacon. Sends page views + key actions to /ev.php
   (dashboard: /stats.php). Opt your own browser out: visit any page with ?tm_ignore=1
   (undo with ?tm_ignore=0). */
(function () {
  "use strict";
  var ignore = false;
  try {
    var q = new URLSearchParams(location.search);
    if (q.has("tm_ignore")) localStorage.setItem("tm-ignore", q.get("tm_ignore") === "0" ? "" : "1");
    ignore = localStorage.getItem("tm-ignore") === "1";
  } catch (_) {}
  if (navigator.webdriver) ignore = true;

  function send(e, extra) {
    if (ignore) return;
    var d = { e: e, p: location.pathname };
    if (extra) for (var k in extra) if (extra[k]) d[k] = extra[k];
    var body = JSON.stringify(d);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon("/ev.php", new Blob([body], { type: "text/plain" }))) return;
    } catch (_) {}
    try { fetch("/ev.php", { method: "POST", body: body, keepalive: true, headers: { "Content-Type": "text/plain" } }); } catch (_) {}
  }

  // Public hook used by main.js for key actions.
  window.tmEvent = function (name, label) { send(name, label ? { x: String(label).slice(0, 120) } : null); };

  // Page view. A "landing" is the first page of a visit: no referrer from our own site.
  var ref = document.referrer || "", internal = false;
  try { internal = !!ref && new URL(ref).hostname.replace(/^www\./, "") === location.hostname.replace(/^www\./, ""); } catch (_) {}
  var pv = {};
  if (!internal) {
    pv.l = 1;
    if (ref) pv.r = ref;
    try {
      var u = new URLSearchParams(location.search);
      pv.us = u.get("utm_source") || u.get("ref") || u.get("source") || "";
      pv.um = u.get("utm_medium") || "";
      pv.uc = u.get("utm_campaign") || "";
    } catch (_) {}
  }
  send("pageview", pv);

  // Outbound clicks (LinkedIn, GitHub, email). Booking buttons open the on-site booking window, so they are not outbound.
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (/^mailto:/i.test(href)) return send("outbound", { x: "email" });
    if (!/^https?:/i.test(href)) return;
    try {
      var h = new URL(href).hostname.replace(/^www\./, "");
      if (h !== location.hostname.replace(/^www\./, "") && !a.classList.contains("js-calendly")) send("outbound", { x: h });
    } catch (_) {}
  }, true);
})();
