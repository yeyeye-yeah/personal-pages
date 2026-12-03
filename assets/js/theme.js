/* ============================================================
   全站深色 / 浅色切换
   - 记住选择（localStorage）
   - 在右上角注入一个很小的切换按钮
   - 切换时派发 themechange 事件，3D 场景据此换色
   ============================================================ */
(function () {
  "use strict";

  var KEY = "yw-theme";
  var root = document.documentElement;

  function read() {
    /* 支持 ?theme=dark 直接进入（方便分享 / 调试） */
    try {
      var q = new URLSearchParams(location.search).get("theme");
      if (q === "dark" || q === "light") return q;
    } catch (e) {}
    try {
      return localStorage.getItem(KEY) || "light";
    } catch (e) {
      return "light";
    }
  }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0a0f0d" : "#f4f2ea");
    var btn = document.getElementById("themeToggle");
    if (btn) {
      btn.textContent = theme === "dark" ? "☀" : "☾";
      btn.setAttribute("aria-label", theme === "dark" ? "切换到浅色" : "切换到深色");
      btn.title = theme === "dark" ? "切换到浅色" : "切换到深色";
    }
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: theme } }));
  }

  function build() {
    if (document.getElementById("themeToggle")) return;
    var btn = document.createElement("button");
    btn.id = "themeToggle";
    btn.type = "button";
    btn.className = "theme-toggle";
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(KEY, next);
      } catch (e) {}
      apply(next);
    });
    document.body.appendChild(btn);
  }

  /* 尽早设置，避免闪白 */
  apply(read());

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      build();
      apply(read());
    });
  } else {
    build();
  }
})();
