/* ============================================================
   自定义光标
   - 透明圆环 + 中心点，跟随鼠标，带轻微缓动
   - 悬停可交互元素时放大并显示标签
   - 触屏 / 减少动效 / 不支持 hover 时不启用
   ============================================================ */
(function () {
  "use strict";

  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!fine || reduced) return;

  var ring, dot, label;
  var mx = window.innerWidth / 2;
  var my = window.innerHeight / 2;
  var rx = mx, ry = my;
  var started = false;

  function build() {
    ring = document.createElement("div");
    ring.className = "cursor-ring";
    ring.setAttribute("aria-hidden", "true");
    label = document.createElement("span");
    label.className = "cursor-label";
    ring.appendChild(label);

    dot = document.createElement("div");
    dot.className = "cursor-dot";
    dot.setAttribute("aria-hidden", "true");

    document.body.appendChild(ring);
    document.body.appendChild(dot);
    document.body.classList.add("has-cursor");
  }

  function labelFor(el) {
    if (!el) return "";
    var explicit = el.getAttribute("data-cursor");
    if (explicit) return explicit;
    if (el.closest(".shot, .plate img, .lb")) return "点击放大";
    if (el.closest("a")) return "";
    if (el.closest("button")) return "";
    return "";
  }

  function setHover(target) {
    if (!ring) return;
    var hit = target && target.closest
      ? target.closest("a, button, [data-cursor], .shot, .plate img, .lb-img")
      : null;

    if (hit) {
      var text = labelFor(hit) || (hit.classList && hit.classList.contains("shot") ? "查看" : "");
      var isDragArea = hit.getAttribute && hit.getAttribute("data-cursor") === "拖动";
      ring.classList.toggle("is-drag", isDragArea);
      ring.classList.toggle("is-hover", !isDragArea);
      label.textContent = isDragArea ? "drag" : "click";
    } else {
      ring.classList.remove("is-hover", "is-drag");
      label.textContent = "";
    }
  }

  function onMove(e) {
    mx = e.clientX;
    my = e.clientY;
    if (!started) {
      started = true;
      rx = mx;
      ry = my;
      ring.style.opacity = "1";
      dot.style.opacity = "1";
      /* 首帧直接定位，避免从屏幕中心滑过来 */
      ring.style.transform = "translate3d(" + rx + "px," + ry + "px,0)";
    }
    dot.style.transform = "translate3d(" + mx + "px," + my + "px,0)";
    setHover(e.target);
  }

  function loop() {
    /* 圆环缓动跟随，制造一点重量感 */
    rx += (mx - rx) * 0.18;
    ry += (my - ry) * 0.18;
    ring.style.transform = "translate3d(" + rx + "px," + ry + "px,0)";
    requestAnimationFrame(loop);
  }

  function boot() {
    build();
    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", function () {
      ring.style.opacity = "0";
      dot.style.opacity = "0";
    });
    document.addEventListener("mouseenter", function () {
      ring.style.opacity = "1";
      dot.style.opacity = "1";
    });
    document.addEventListener("mousedown", function () { ring.classList.add("is-down"); });
    document.addEventListener("mouseup", function () { ring.classList.remove("is-down"); });
    requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
