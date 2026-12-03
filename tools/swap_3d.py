# -*- coding: utf-8 -*-
import io, re

path = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3\index.html"
s = io.open(path, encoding="utf-8").read()

new_main = '''      <div class="room-main">
        <div class="stage" id="stage">
          <canvas id="gl" aria-label="六枚棋子的 3D 棋盘"></canvas>
          <div class="labels" id="labels" aria-hidden="true"></div>
        </div>

        <nav class="mobile-legend" id="mobileLegend" aria-label="板块图例">
          <button type="button" data-slot="1"><b>01</b>基本信息</button>
          <button type="button" data-slot="2"><b>02</b>实习经验</button>
          <button type="button" data-slot="3"><b>03</b>校内任职</button>
          <button type="button" data-slot="4"><b>04</b>项目经历</button>
          <button type="button" data-slot="5"><b>05</b>技能与荣誉</button>
          <button type="button" data-slot="6"><b>06</b>摄影辑录</button>
        </nav>
      </div>

'''

start = s.index('<div class="room-main">')
end = s.index('<footer class="room-foot">')
s = s[:start] + new_main + s[end:]

# 脚本：importmap + 模块
s = re.sub(r'\s*<script src="assets/js/chess\.js"></script>', '', s)
s = s.replace('    <script src="assets/js/cursor.js"></script>',
'''    <script type="importmap">
      { "imports": { "three": "./assets/js/vendor/three.module.js" } }
    </script>
    <script type="module" src="assets/js/chess3d.js"></script>
    <script src="assets/js/cursor.js"></script>''')

io.open(path, "w", encoding="utf-8").write(s)
print("html updated")
