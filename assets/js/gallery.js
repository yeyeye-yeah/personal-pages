/* ============================================================
   摄影页：系列索引、筛选、瀑布流与灯箱
   依赖 photos.js 提供 window.PHOTOS
   ============================================================ */
(function () {
  "use strict";

  var PHOTOS = (window.PHOTOS || { series: [], photos: [] });
  var BASE = document.documentElement.getAttribute("data-base") || "";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  var seriesList = PHOTOS.series || [];
  var all = PHOTOS.photos || [];
  var current = "all";
  var visible = all.slice();
  var index = 0;

  /* ---------------- 系列索引 ---------------- */
  function renderSeriesIndex() {
    var dl = $("#seriesIndex");
    if (!dl) return;
    seriesList.forEach(function (s, i) {
      var item = document.createElement("div");
      item.className = "series-item";
      item.innerHTML =
        "<dt><span class=\"num\">" + String(i + 1).padStart(2, "0") + "</span>" + esc(s.name) +
        "<em>" + esc(s.en || "") + "</em></dt>" +
        "<dd>" + esc(s.desc || "") + " · " + s.count + " 张</dd>";
      dl.appendChild(item);
    });
    var total = $("#galTotal");
    if (total) total.textContent = all.length + " Frames / " + seriesList.length + " Series";
  }

  /* ---------------- 筛选 ---------------- */
  function renderTabs() {
    var box = $("#tabs");
    if (!box) return;
    var defs = [{ slug: "all", name: "全部", count: all.length }].concat(
      seriesList.map(function (s) { return { slug: s.slug, name: s.name, count: s.count }; })
    );
    defs.forEach(function (d) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tab" + (d.slug === "all" ? " on" : "");
      b.setAttribute("data-slug", d.slug);
      b.innerHTML = esc(d.name) + '<span class="n">' + d.count + "</span>";
      b.addEventListener("click", function () {
        current = d.slug;
        $$(".tab", box).forEach(function (t) { t.classList.toggle("on", t === b); });
        renderGrid();
      });
      box.appendChild(b);
    });
  }

  /* ---------------- 网格 ---------------- */
  function renderGrid() {
    var grid = $("#grid");
    if (!grid) return;
    grid.innerHTML = "";

    visible = current === "all" ? all.slice() : all.filter(function (p) { return p.slug === current; });

    visible.forEach(function (p, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shot" + (p.color ? " is-color" : "");
      btn.setAttribute("aria-label", "放大查看：" + p.title);
      btn.innerHTML =
        '<img src="' + BASE + "assets/photos/thumb/" + p.file + '"' +
        ' alt="' + esc(p.title) + '" width="' + p.w + '" height="' + p.h + '"' +
        ' loading="' + (i < 9 ? "eager" : "lazy") + '" decoding="async">' +
        '<span class="shot-meta"><span class="shot-title">' + esc(p.title) + "</span>" +
        '<span class="shot-no">' + String(i + 1).padStart(2, "0") + "</span></span>";

      btn.addEventListener("click", function () { open(i); });
      grid.appendChild(btn);
    });

    var note = $("#galNote");
    if (note) {
      note.textContent = current === "all"
        ? "全部 " + visible.length + " 张"
        : (seriesList.filter(function (s) { return s.slug === current; })[0] || {}).name + " · " + visible.length + " 张";
    }
  }

  /* ---------------- 灯箱 ---------------- */
  var lb, lbImg, lbTitle, lbSeries, lbCounter;

  function open(i) {
    if (!visible.length) return;
    index = i;
    lb.hidden = false;
    document.body.classList.add("locked");
    paint();
    requestAnimationFrame(function () { lb.classList.add("on"); });
  }

  function paint() {
    var p = visible[index];
    if (!p) return;
    lbImg.src = BASE + "assets/photos/full/" + p.file;
    lbImg.alt = p.title;
    lbTitle.textContent = p.title;
    lbSeries.textContent = p.series + (p.color ? " · 彩色" : " · 黑白");
    lbCounter.textContent = String(index + 1).padStart(2, "0") + " / " + String(visible.length).padStart(2, "0");
  }

  function close() {
    lb.classList.remove("on");
    document.body.classList.remove("locked");
    setTimeout(function () { lb.hidden = true; lbImg.removeAttribute("src"); }, 260);
  }

  function step(n) {
    if (!visible.length) return;
    index = (index + n + visible.length) % visible.length;
    paint();
  }

  function initLightbox() {
    lb = $("#lb");
    if (!lb) return;
    lbImg = $("#lbImg");
    lbTitle = $("#lbTitle");
    lbSeries = $("#lbSeries");
    lbCounter = $("#lbCounter");

    $("#lbClose").addEventListener("click", close);
    $("#lbPrev").addEventListener("click", function () { step(-1); });
    $("#lbNext").addEventListener("click", function () { step(1); });
    $(".lb").addEventListener("click", function (e) {
      if (e.target === lb || e.target.classList.contains("lb-stage")) close();
    });

    document.addEventListener("keydown", function (e) {
      if (lb.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    });

    /* 触屏左右滑动 */
    var startX = null;
    lb.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) step(dx > 0 ? -1 : 1);
      startX = null;
    }, { passive: true });
  }

  function boot() {
    var cfg = (window.SITE && window.SITE.photography) || {};
    var lead = $("#galLead");
    if (lead && cfg.lead) lead.textContent = cfg.lead;

    renderSeriesIndex();
    renderTabs();
    renderGrid();
    initLightbox();

    /* 支持 photography/index.html#mimeng 直接打开某一系列 */
    var hash = (location.hash || "").replace("#", "");
    if (hash) {
      var tab = document.querySelector('.tab[data-slug="' + hash + '"]');
      if (tab) {
        tab.click();
        var grid = document.getElementById("grid");
        if (grid) {
          setTimeout(function () {
            grid.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 120);
        }
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();

