/* ============================================================
   彩色作品页：渲染图片随笔 + 灯箱
   依赖 colors.js 的 window.COLORS
   ============================================================ */
(function () {
  "use strict";

  var DATA = window.COLORS || { photos: [] };
  var BASE = document.documentElement.getAttribute("data-base") || "";
  var $ = function (s, r) { return (r || document).querySelector(s); };

  /* 版式节奏：依次交替，避免整页过于规整 */
  var LAYOUT = ["full", "right", "left", "wide", "right", "full", "left", "wide", "right", "full"];

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  var photos = DATA.photos || [];
  var index = 0;

  function render() {
    var lead = $("#cwLead");
    if (lead && DATA.intro) lead.textContent = DATA.intro;

    var count = $("#cwCount");
    if (count) count.textContent = photos.length + " Frames";

    var essay = $("#essay");
    var toc = $("#cwToc");
    if (!essay) return;

    photos.forEach(function (p, i) {
      var fig = document.createElement("figure");
      fig.className = "plate plate--" + (LAYOUT[i % LAYOUT.length] || "wide");
      fig.id = "p" + (i + 1);

      fig.innerHTML =
        '<img src="' + BASE + "assets/photos/full/" + p.file + '" alt="' + esc(p.title) + '"' +
        ' width="' + p.w + '" height="' + p.h + '"' +
        ' loading="' + (i < 2 ? "eager" : "lazy") + '" decoding="async">' +
        "<figcaption>" +
        '<span class="plate-no">' + String(i + 1).padStart(2, "0") + "</span>" +
        '<span class="plate-title">' + esc(p.title) + "</span>" +
        '<span class="plate-en">' + esc(p.en || "") + "</span>" +
        '<span class="plate-desc">' + esc(p.caption || "") + "</span>" +
        "</figcaption>";

      fig.querySelector("img").addEventListener("click", function () { open(i); });
      essay.appendChild(fig);

      if (toc) {
        var a = document.createElement("a");
        a.href = "#p" + (i + 1);
        a.innerHTML = '<span class="n">' + String(i + 1).padStart(2, "0") + "</span>" + esc(p.title);
        toc.appendChild(a);
      }
    });
  }

  /* ---------- 灯箱 ---------- */
  var lb, lbImg, lbTitle, lbSeries, lbCounter;

  function open(i) {
    if (!photos.length) return;
    index = i;
    lb.hidden = false;
    document.body.classList.add("locked");
    paint();
    requestAnimationFrame(function () { lb.classList.add("on"); });
  }

  function paint() {
    var p = photos[index];
    lbImg.src = BASE + "assets/photos/full/" + p.file;
    lbImg.alt = p.title;
    lbTitle.textContent = p.title;
    lbSeries.textContent = p.en || "Color Works";
    lbCounter.textContent = String(index + 1).padStart(2, "0") + " / " + String(photos.length).padStart(2, "0");
  }

  function close() {
    lb.classList.remove("on");
    document.body.classList.remove("locked");
    setTimeout(function () { lb.hidden = true; lbImg.removeAttribute("src"); }, 260);
  }

  function step(n) {
    index = (index + n + photos.length) % photos.length;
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
    $("#lb").addEventListener("click", function (e) {
      if (e.target === lb || e.target.classList.contains("lb-stage")) close();
    });

    document.addEventListener("keydown", function (e) {
      if (lb.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    });

    var startX = null;
    lb.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) step(dx > 0 ? -1 : 1);
      startX = null;
    }, { passive: true });
  }

  /* ---------- 章节索引高亮 ---------- */
  function initTocSpy() {
    var toc = $("#cwToc");
    if (!toc) return;
    var links = Array.prototype.slice.call(toc.querySelectorAll("a"));
    var plates = Array.prototype.slice.call(document.querySelectorAll(".plate"));
    if (!links.length || !plates.length) return;

    var ticking = false;
    function update() {
      ticking = false;
      var probe = window.innerHeight * 0.35;
      var active = 0;
      plates.forEach(function (p, i) {
        if (p.getBoundingClientRect().top <= probe) active = i;
      });
      links.forEach(function (a, i) { a.classList.toggle("on", i === active); });
      var current = links[active];
      if (current && toc.scrollWidth > toc.clientWidth) {
        var left = current.offsetLeft - toc.clientWidth / 2 + current.offsetWidth / 2;
        toc.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
      }
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
  }

  function boot() {
    render();
    initLightbox();
    initTocSpy();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
