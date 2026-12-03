/* ============================================================
   点击爆点小特效
   - 在非链接 / 非按钮的位置按下左键，冒出一小簇像素方块
   - 自带样式，不依赖各页面的 CSS
   ============================================================ */
(function () {
  "use strict";

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var STYLE = [
    ".px-burst{position:fixed;left:0;top:0;z-index:600;pointer-events:none;width:0;height:0}",
    ".px-burst i{position:absolute;display:block;width:var(--s);height:var(--s);",
    "background:var(--c);animation:pxBurst var(--t) cubic-bezier(.16,.84,.36,1) forwards}",
    "@keyframes pxBurst{",
    "0%{transform:translate(-50%,-50%) rotate(0deg) scale(1);opacity:1}",
    "70%{opacity:1}",
    "100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) rotate(var(--r)) scale(.35);opacity:0}",
    "}"
  ].join("");

  function injectStyle() {
    if (document.getElementById("pxBurstStyle")) return;
    var st = document.createElement("style");
    st.id = "pxBurstStyle";
    st.textContent = STYLE;
    document.head.appendChild(st);
  }

  function palette() {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    return dark
      ? ["#e6f2ec", "#b7d3c8", "#7d9a90", "#efe0bd"]
      : ["#14140f", "#4a4a3f", "#8d8d80", "#b9f3dd"];
  }

  function burst(x, y) {
    injectStyle();
    var colors = palette();
    var wrap = document.createElement("div");
    wrap.className = "px-burst";
    wrap.style.transform = "translate(" + x + "px," + y + "px)";

    var n = 9 + Math.floor(Math.random() * 4);
    for (var i = 0; i < n; i++) {
      var el = document.createElement("i");
      var ang = Math.random() * Math.PI * 2;
      var dist = 26 + Math.random() * 46;
      var size = 3 + Math.random() * 4;
      el.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      el.style.setProperty("--dy", Math.sin(ang) * dist + "px");
      el.style.setProperty("--r", (Math.random() * 180 - 90).toFixed(0) + "deg");
      el.style.setProperty("--s", size.toFixed(1) + "px");
      el.style.setProperty("--c", colors[i % colors.length]);
      el.style.setProperty("--t", (380 + Math.random() * 260).toFixed(0) + "ms");
      el.style.left = (Math.random() * 6 - 3).toFixed(1) + "px";
      el.style.top = (Math.random() * 6 - 3).toFixed(1) + "px";
      wrap.appendChild(el);
    }

    document.body.appendChild(wrap);
    setTimeout(function () {
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    }, 760);
  }

  function isInteractive(el) {
    if (!el || !el.closest) return false;
    return !!el.closest("a, button, input, textarea, select, label, [role='button'], .theme-toggle, .gb-btn");
  }

  document.addEventListener(
    "pointerdown",
    function (e) {
      if (e.button !== 0) return;
      if (isInteractive(e.target)) return;
      burst(e.clientX, e.clientY);
    },
    { passive: true }
  );
})();
