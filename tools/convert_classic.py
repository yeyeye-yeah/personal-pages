# -*- coding: utf-8 -*-
import io, re
root = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3"
p = root + r"\assets\js\chess3d.js"
s = io.open(p, encoding="utf-8").read()

s = s.replace('import * as THREE from "three";\n', '/* global THREE */\n')
s = s.replace('FragColor', 'FragColor')

# 启动：改为同步读取内嵌数据
old_boot = s[s.index('/* ---------- 启动 ---------- */'):]
new_boot = '''/* ---------- 启动 ---------- */
function boot() {
  if (!window.THREE) {
    throw new Error("three.js 未加载");
  }
  resize();
  window.addEventListener("resize", resize);

  const data = window.CHESS_GEO;
  if (!data) throw new Error("棋盘模型数据未加载");

  buildScene(data);
  document.documentElement.classList.add("ready");
  requestAnimationFrame(frame);
}

try {
  boot();
} catch (err) {
  console.error("3D scene failed:", err);
  const el = document.createElement("p");
  el.className = "gl-error";
  el.textContent = "3D 场景加载失败：" + err.message;
  if (stage) stage.appendChild(el);
}
'''
s = s.replace(old_boot, new_boot)
io.open(p, "w", encoding="utf-8").write(s)
print("js converted to classic script")

# HTML：换成传统脚本
h = root + r"\index.html"
html = io.open(h, encoding="utf-8").read()
html = html.replace('''    <script type="importmap">
      { "imports": { "three": "./assets/js/vendor/three.module.js" } }
    </script>
    <script type="module" src="assets/js/chess3d.js"></script>''',
'''    <script src="assets/js/vendor/three.min.js"></script>
    <script src="assets/models/chess-data.js"></script>
    <script src="assets/js/chess3d.js"></script>''')
io.open(h, "w", encoding="utf-8").write(html)
print("html scripts updated")
