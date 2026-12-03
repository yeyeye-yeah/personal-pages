# -*- coding: utf-8 -*-
"""生成六枚棋子各自的独立页面，把旧版内容全部内嵌进来（不再链接旧页面）。"""
import io
import json
import os

ROOT = r"C:\Users\ye1sn\Documents\deepseek-harness\default-workspace\personal-site-v3"
OUT = os.path.join(ROOT, "pages")
os.makedirs(OUT, exist_ok=True)


def load_js(name):
    s = io.open(os.path.join(ROOT, "assets", "js", name), encoding="utf-8").read()
    return json.loads(s[s.index("{"): s.rindex("}") + 1])


PHOTOS = load_js("photos.js")
COLORS = load_js("colors.js")

SHELL = """<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#f4f2ea" />
    <title>{title} — 叶吴承</title>
    <link rel="icon" href="../assets/img/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="../assets/css/page.css" />
  </head>
  <body>
    <div class="wrap">
      <nav class="top">
        <a href="../index.html">← 回到棋盘</a>
        <span>{no} / {en}</span>
      </nav>
{tabs}

      <header class="head">
        <p class="kicker">{en}</p>
        <h1>{title}</h1>
      </header>

{body}
    </div>
    <script src="../assets/js/theme.js"></script>
    <script src="../assets/js/cursor.js"></script>
    <script src="../assets/js/fx.js"></script>
  </body>
</html>
"""

# ---------------------------------------------------------------- 摄影

LIGHTBOX_HTML = """
      <div class="lb" id="lightbox" hidden>
        <button class="lb-close" type="button" aria-label="返回">← 返回</button>
        <img class="lb-img" alt="" />
        <p class="lb-bar"><span class="lb-count"></span><span class="lb-tip">← → 切换 · Esc 返回</span></p>
      </div>

      <script>
        (function () {
          var lb = document.getElementById("lightbox");
          if (!lb) return;
          var img = lb.querySelector(".lb-img");
          var count = lb.querySelector(".lb-count");
          var shots = [];
          var idx = 0;

          function open(i) {
            idx = i;
            var a = shots[idx];
            img.src = a.getAttribute("data-full");
            var inner = a.querySelector("img");
            img.alt = inner ? inner.alt : "";
            count.textContent = (idx + 1) + " / " + shots.length;
            lb.hidden = false;
            document.body.classList.add("lb-open");
          }
          function close() {
            lb.hidden = true;
            img.removeAttribute("src");
            document.body.classList.remove("lb-open");
          }
          function step(n) { open((idx + n + shots.length) % shots.length); }

          Array.prototype.forEach.call(document.querySelectorAll(".shot"), function (a) {
            a.addEventListener("click", function (ev) {
              ev.preventDefault();
              shots = Array.prototype.slice.call(document.querySelectorAll(".shot"));
              open(shots.indexOf(a));
            });
          });

          lb.querySelector(".lb-close").addEventListener("click", close);
          lb.addEventListener("click", function (ev) {
            if (ev.target === lb || ev.target.classList.contains("lb-img")) close();
          });
          document.addEventListener("keydown", function (ev) {
            if (lb.hidden) return;
            if (ev.key === "Escape") close();
            if (ev.key === "ArrowLeft") step(-1);
            if (ev.key === "ArrowRight") step(1);
          });
        })();
      </script>
"""

def photo_body():
    bw_cells = []
    for series in PHOTOS["series"]:
        items = [p for p in PHOTOS["photos"] if p["slug"] == series["slug"]]
        shots = "".join(
            f'<a class="shot" data-full="../assets/photos/full/{p["file"]}" href="../assets/photos/full/{p["file"]}">'
            f'<img src="../assets/photos/thumb/{p["file"]}" alt="{p["title"]}" loading="lazy" />'
            f'<span>{p["title"]}</span></a>'
            for p in items
        )
        bw_cells.append(
            f"""      <div class="series">
          <h2>{series["name"]} {series["en"]} · {series["count"]} 张</h2>
          <p class="series-desc">{series["desc"]}</p>
          <div class="grid">{shots}</div>
        </div>"""
        )

    COLOR_ORDER = [
        "红檐夜色", "夜殿", "窗中黄鹤", "千灯", "铜炉青霞",
        "夜莲", "蓝睡莲", "合欢", "搁浅", "黑天鹅",
    ]
    ordered = sorted(
        COLORS["photos"],
        key=lambda p: COLOR_ORDER.index(p["title"]) if p["title"] in COLOR_ORDER else 99,
    )
    color_cells = "".join(
        f'<a class="shot" data-full="../assets/photos/full/{p["file"]}" href="../assets/photos/full/{p["file"]}">'
        f'<img src="../assets/photos/thumb/{p["file"]}" alt="{p["title"]}" loading="lazy" />'
        f'<span>{p["title"]}</span></a>'
        for p in ordered
    )

    return f"""      <section class="pane" data-pane="bw">
{"".join(bw_cells)}
      </section>

      <section class="pane" data-pane="color" hidden>
        <div class="series">
          <h2>彩色 · {len(COLORS["photos"])} 张</h2>
          <p class="series-desc">{COLORS["intro"]}</p>
          <div class="grid color-grid">{color_cells}</div>
        </div>
      </section>

      <script>
        (function () {{
          var tabs = document.querySelectorAll(".tab");
          var panes = document.querySelectorAll(".pane");
          tabs.forEach(function (t) {{
            t.addEventListener("click", function () {{
              tabs.forEach(function (x) {{ x.classList.remove("is-on"); }});
              t.classList.add("is-on");
              var key = t.getAttribute("data-tab");
              panes.forEach(function (pane) {{
                pane.hidden = pane.getAttribute("data-pane") !== key;
              }});
            }});
          }});
        }})();
      </script>""" + LIGHTBOX_HTML


# ---------------------------------------------------------------- 项目
CHARTS = [
    ("funnel.png", "样本筛选：23,793 条原始记录 → 436 条 → 308 条核心二创"),
    ("timeline.png", "七个活动阶段的划分与时间轴，以直播日 T0 为基准"),
    ("density.png", "各阶段的发布密度：预热期与活动期明显更集中"),
    ("years.png", "样本作品的发布年份分布"),
    ("types.png", "二创内容类型构成：混剪、手书、攻略、抽卡分析等"),
    ("logdist.png", "播放量取对数后的分布，接近正态，适合做 OLS"),
    ("scatter.png", "活动阶段与播放量的散点关系"),
    ("box.png", "各阶段播放量的箱线对比，看中位数与离散度"),
    ("coef.png", "OLS 回归系数（log 播放量 + 1、HC3 稳健标准误）"),
    ("engagement.png", "各阶段互动率对比"),
]


def projects_body():
    charts = "".join(
        f'<figure class="chart"><img src="../assets/img/charts/{f}" alt="{cap}" loading="lazy" />'
        f"<figcaption>{cap}</figcaption></figure>"
        for f, cap in CHARTS
    )
    return f"""      <section class="block">
        <h2>概览</h2>
        <dl class="meta">
          <div><dt>时间</dt><dd>2026</dd></div>
          <div><dt>课程</dt><dd>传播数据分析</dd></div>
          <div><dt>我的角色</dt><dd>数据清洗 / 分析 / 报告</dd></div>
          <div><dt>核心样本</dt><dd>308 条玩家二创</dd></div>
        </dl>
        <p style="margin-top: 18px">《明日方舟》传播数据分析 · 三人团队 · 课程大作业 · 指导教师 董庆兴</p>
      </section>

      <section class="block">
        <h2>想回答的问题</h2>
        <p>周年庆并不是某一天的活动，而是一个持续传播的周期：直播预告、周年直播、活动开启、限定角色与联动信息发布，再到玩家体验与后续讨论。官方在这个过程中提供议题和素材，玩家再通过混剪、手书、攻略、抽卡分析和整活视频进行二次创作。</p>
        <p>所以只看官方 PV 的播放量，并不能说明周年活动的传播效果。研究要问的是：活动周期会不会改变玩家二创的发布节奏，不同阶段的流量与互动表现是否不同，这些差异在控制内容类型之后是否仍然存在。</p>
      </section>

      <section class="block">
        <h2>数据与结论</h2>
        <ul>
          <li>23,793 条原始记录 → 308 条核心二创样本，切分七个活动阶段。</li>
          <li>OLS 回归（log 播放量 + 1、HC3 稳健标准误）：直播后预热期播放量估计 <strong>+180.3%</strong>。</li>
          <li>控制内容类型后，阶段差异依然显著；互动率与播放量的关系弱于预期。</li>
        </ul>
      </section>

      <section class="block">
        <h2>图表</h2>
        <div class="charts">{charts}</div>
      </section>"""


# ---------------------------------------------------------------- 页面
PAGES = {
    "profile": {
        "no": "01", "en": "PROFILE", "title": "基本信息与教育背景",
        "lede": "叶吴承，武汉大学新闻与传播学院网络传播系 2024 级本科生。做过直播运营、公众号编辑与传播数据分析。",
        "tabs": "",
        "body": """      <section class="block">
        <h2>基本信息</h2>
        <dl class="meta">
          <div><dt>姓名</dt><dd>叶吴承</dd></div>
          <div><dt>年龄</dt><dd>21</dd></div>
          <div><dt>籍贯</dt><dd>浙江 · 杭州</dd></div>
          <div><dt>政治面貌</dt><dd>共青团员</dd></div>
        </dl>
      </section>

      <section class="block">
        <h2>教育背景</h2>
        <div class="entry">
          <p class="when">2024.06 — 至今</p>
          <p class="what">武汉大学 · 新闻与传播学院 · 网络传播系（本科）</p>
          <p class="where">网络传播方向，主修传播学理论、研究方法与数据科学。</p>
        </div>
      </section>

      <section class="block">
        <h2>主修课程</h2>
        <ul>
          <li>传播学研究方法、传播理论</li>
          <li>数据科学导论、媒介经济学</li>
          <li>公共关系学、媒介经营与管理</li>
          <li>新媒体内容生产与分发、摄影技术</li>
        </ul>
      </section>

      <section class="block">
        <h2>概览</h2>
        <p>2025 年暑假在生根餐饮管理（上海）有限公司的视频与直播矩阵实习，负责直播后台、直播间运营维护与宣传视频拍摄剪辑；回校后在校学生会新闻宣传部做了两年公众号相关工作。</p>
        <p>课余参与两个三人团队项目：一个是 Unity 卡牌肉鸽的内容设计，一个是《明日方舟》周年活动周期的传播数据分析。</p>
        <p>邮箱：<a href="mailto:ye1sn2@126.com">ye1sn2@126.com</a></p>
      </section>""",
    },
    "internship": {
        "no": "02", "en": "INTERNSHIP", "title": "实习经验",
        "lede": "在餐饮品牌的直播与视频矩阵做过完整一季的实习：从直播间搭建、设备调试，到六小时直播的后台值守。",
        "tabs": "",
        "body": """      <section class="block">
        <h2>工作经历</h2>
        <div class="entry">
          <p class="when">2025.07 — 2025.09</p>
          <p class="what">生根餐饮管理（上海）有限公司</p>
          <p class="where">视频与直播矩阵 · 实习</p>
        </div>
      </section>

      <section class="block">
        <h2>做了什么</h2>
        <ul>
          <li>负责直播后台管理、直播间运营维护、宣传视频拍摄、内建视频剪辑与网络评价调查。</li>
          <li>独立完成六小时直播的后台值守：信息分发、观众互动、问题解答、电商配货补给多线并行。</li>
          <li>完成后台商品与礼品的配给、分发与邮寄；对多平台商品评价做多维度调查并整合反馈。</li>
          <li>参与直播间的搭建与设备调试，处理直播过程中的突发状况。</li>
        </ul>
      </section>

      <section class="block">
        <h2>收获</h2>
        <p class="indent">完整跑过一场直播从搭建到收尾的全流程：前期参与直播间搭建与设备调试，确认机位、收音与网络；开播后守后台，把信息分发、观众互动、问题解答和电商配货补给几条线同时推进；结束后整理商品与礼品的配给、分发与邮寄记录。</p>
        <p class="indent">六小时不间断的直播后台，让我习惯了把注意力拆成几份：一边盯弹幕里真正需要回的问题，一边盯库存与上架节奏，避免在高峰期漏掉任何一条。这种"先排序、再处理"的习惯，后来做数据清洗和项目协作时也用得上。</p>
        <p class="indent">此外还做了多平台近期商品评价的调查，把零散的评价整理成可以反馈给团队的信息；以及宣传视频的拍摄与内建视频剪辑，理解了素材从拍到剪再到发布的链路。</p>
      </section>""",
    },
    "campus": {
        "no": "03", "en": "CAMPUS", "title": "校内任职情况",
        "lede": "先在学生会未来学院做学员，之后留任新闻宣传部：做过微信公众号组的成员，也做过发展与改革组的职能组委员。",
        "tabs": "",
        "body": """      <section class="block">
        <h2>任职</h2>
        <div class="entry">
          <p class="when">2024 — 2025</p>
          <p class="what">武汉大学学生会未来学院</p>
          <p class="where">获 2024—2025 学年优秀学员、2025—2026 学年优秀职委。</p>
        </div>
        <div class="entry" style="margin-top: 26px">
          <p class="when">2025.08 — 2026.06</p>
          <p class="what">校学生会新闻宣传部 · 发展与改革组 职能组委员</p>
          <ul>
            <li>在微信公众号组工作一年后留任，担任为期一年的职能组委员。</li>
            <li>维持与保证部门稳定运行，负责会议记录、活动后勤安排等工作。</li>
            <li>负责内建公众号推文的编辑、审核与发布；组织人物志撰写、见面会、金秋摄影设计大赛幕后等内建活动。</li>
            <li>参与新闻宣传部 2026 年毕业大会的筹备与主持。</li>
          </ul>
        </div>
        <div class="entry" style="margin-top: 26px">
          <p class="when">2024.09 — 2025.06</p>
          <p class="what">校学生会新闻宣传部 · 微信公众号组 成员</p>
          <ul>
            <li>联合发表多篇原创推文，如《在南二门，赴一场永不散场的青春宴席》等。</li>
            <li>修改审核帮推及其他内容，帮助发表各学院推送。</li>
            <li>参与线下排班，在金秋艺术节现场进行内容写作与推送。</li>
          </ul>
        </div>
      </section>

      <section class="block">
        <h2>参与过的推文</h2>
        <div class="works">
          <a class="work" href="https://mp.weixin.qq.com/s/c7ELY8-G6816kH5bo9MvDQ" target="_blank" rel="noopener">
            <span class="work-kicker">公众号 · 联合创作</span>
            <span class="work-title">在南二门，赴一场永不散场的青春宴席</span>
            <span class="work-desc">写校园里最后一条夜宵街。</span>
          </a>
          <a class="work" href="https://mp.weixin.qq.com/s/Q8FVux0iHaumdKUxoELykw" target="_blank" rel="noopener">
            <span class="work-kicker">人物志 · 采写</span>
            <span class="work-title">新宣人物 | 走走停停看风景</span>
            <span class="work-desc">部门人物采访与成稿，收录于「新宣人物」栏目。</span>
          </a>
          <a class="work" href="https://mp.weixin.qq.com/s/lnPXgLl1aj4zD1Vh3WRCYA" target="_blank" rel="noopener">
            <span class="work-kicker">金秋情景剧 · 排版</span>
            <span class="work-title">珞珈金秋 | 第三十六届珞珈金秋艺术节「俏…」</span>
            <span class="work-desc">第三十六届珞珈金秋艺术节，参与该篇推文的排版与发布。</span>
          </a>
        </div>
      </section>""",
    },
    "projects": {
        "no": "04", "en": "PROJECTS", "title": "项目经历",
        "lede": "三个项目：一个游戏原型、一份传播数据研究，以及一个带可玩白模的游戏系统设计。",
        "tabs": "",
        "body": """      <section class="block">
        <h2>两个项目</h2>
        <div class="works">
          <a class="work" href="project-card.html">
            <span class="work-kicker">Project 01 · Unity / 卡牌策略</span>
            <span class="work-title">人生主题卡牌肉鸽</span>
            <span class="work-desc">三人团队，把「成长」与「策略」做成可玩的人生叙事。开发中，已有 demo。</span>
          </a>
          <a class="work" href="project-arknights.html">
            <span class="work-kicker">Project 02 · 传播数据分析</span>
            <span class="work-title">活动周期与二创流量的关联量化研究</span>
            <span class="work-desc">23,793 条原始记录 → 308 条核心样本，七个活动阶段，OLS 回归。</span>
          </a>
          <a class="work" href="project-blockout.html">
            <span class="work-kicker">Project 03 · 游戏系统设计</span>
            <span class="work-title">共同声明：危机与共识</span>
            <span class="work-desc">回合制政治—人道资源管理模拟，含可运行的地图白模。</span>
          </a>
        </div>
      </section>""",
    },
    "project-card": {
        "no": "04a", "en": "PROJECT 01", "title": "人生主题卡牌肉鸽",
        "lede": "一个把「成长」做成策略的游戏：你在牌桌上做选择，选择累积成人生。",
        "tabs": "",
        "body": """      <section class="block">
        <h2>概览</h2>
        <dl class="meta">
          <div><dt>类型</dt><dd>卡牌 · 肉鸽</dd></div>
          <div><dt>引擎</dt><dd>Unity</dd></div>
          <div><dt>团队</dt><dd>三人</dd></div>
          <div><dt>状态</dt><dd>开发中，已有 demo</dd></div>
        </dl>
      </section>

      <section class="block">
        <h2>我做了什么</h2>
        <ul>
          <li>参与内容设计，把「成长」与「策略」结合成可玩的人生叙事。</li>
          <li>参与试玩验证流程完整性，记录卡点并提出改进建议。</li>
          <li>和团队一起打磨卡牌的取舍：强度、代价、出现的时机。</li>
        </ul>
      </section>

      <section class="block">
        <h2>想法</h2>
        <p>肉鸽的乐趣在于每局都不一样，而人生主题让这种随机有了意义：拿到的不是更强的牌，而是更像你的选择。</p>
        <p><a href="projects.html">← 返回项目列表</a></p>
      </section>""",
    },
    "project-blockout": {
        "no": "04c", "en": "PROJECT 03", "title": "共同声明：危机与共识",
        "lede": "一款回合制政治—人道资源管理模拟游戏，这里嵌入的是可以直接操作的地图白模。",
        "tabs": "",
        "body": """      <section class="block">
        <h2>概览</h2>
        <dl class="meta">
          <div><dt>类型</dt><dd>回合制策略模拟</dd></div>
          <div><dt>实现</dt><dd>原生 HTML + JS 白模</dd></div>
          <div><dt>范围</dt><dd>P0 垂直切片 R01–R06</dd></div>
          <div><dt>状态</dt><dd>可运行白模</dd></div>
        </dl>
      </section>

      <section class="block">
        <h2>它是什么</h2>
        <p>你是一场气候峰会的组织者。你能拿到漂亮的承诺，但很难让它变成真正送到灾区的物资。玩家扮演轮值主席国、受邀小岛国或人道协调员，在六个战略阶段内争取共识、撮合资金、推进交付，最终面对一个由自己行为推导出的结局。</p>
      </section>

      <section class="block">
        <h2>四条设计支柱</h2>
        <ul>
          <li>承诺 ≠ 执行：认捐、落实、拨付、送达、核验是五件不同的事，任何一环都可能断裂。</li>
          <li>协商一致不是多数票：缺席、不加入、保留意见、未解红线各自独立建模。</li>
          <li>救援不设政治前提：人道分配只看需求、缺口与可达性，用支持声明换救援会被引擎直接拒绝。</li>
          <li>一切可复现：同一随机种子下，所有检定与事件抽样完全一致，便于复盘与数值调优。</li>
        </ul>
      </section>

      <section class="block">
        <h2>白模</h2>
        <p>下面是可操作的原型：门厅选择身份进入，地图上分布事件、地区、席位与会场四类信标，左栏收纳、右栏战况、底栏动作。</p>
        <div class="game-frame">
          <iframe src="../assets/game/blockout.html" title="共同声明 关卡白模" loading="lazy"></iframe>
        </div>
        <p class="frame-note">
          <a href="../assets/game/blockout.html" target="_blank" rel="noopener">在新窗口打开白模 →</a>
        </p>
      </section>

      <section class="block">
        <h2>返回</h2>
        <p><a href="projects.html">← 返回项目列表</a></p>
      </section>""",
    },
    "project-arknights": {
        "no": "04b", "en": "PROJECT 02", "title": "活动周期与二创流量的关联量化研究",
        "lede": "基于《明日方舟》传播数据的实证分析：活动周期会不会改变玩家二创的发布节奏。",
        "tabs": "",
        "body": projects_body() + """
      <section class="block">
        <h2>返回</h2>
        <p><a href="projects.html">← 返回项目列表</a></p>
      </section>""",
    },
    "skills": {
        "no": "05", "en": "SKILLS", "title": "技能特长与荣誉证书",
        "lede": "语言、计算机、视频剪辑与图片编辑、推文撰写与编排、团队能力，另有六项荣誉证书。",
        "tabs": "",
        "body": """      <section class="block">
        <h2>技能</h2>
        <ul>
          <li><strong>语言能力</strong>：大学英语 4 级、6 级证书，能够熟练地进行交流、读写。</li>
          <li><strong>计算机</strong>：熟练操作 Windows 平台上的各类应用软件，如 Word、Excel 等办公软件；熟练掌握 python、html 语言，初步掌握 Java、R 语言编程。</li>
          <li><strong>视频剪辑与图片编辑</strong>：熟练掌握 Ps、Pr、Lr、Au 软件的使用；同时也会可画、剪映、达芬奇使用。</li>
          <li><strong>推文撰写与编排</strong>：曾有为期一年的校学生会公众号推文排版工作任职；有为期一年的校学生会部门内建公众号审核工作经验。</li>
          <li><strong>团队能力</strong>：具有丰富的团队组建与扩充经验和项目管理与协调经验，学生实践活动组织活动。</li>
        </ul>
      </section>

      <section class="block">
        <h2>荣誉证书</h2>
        <ul>
          <li>英语六级 631 分，听说读写能力良好，能流利地用英语进行日常交流，能快速浏览英文文档。</li>
          <li>第 17 届全国大学生广告艺术大赛湖北赛区优秀奖。</li>
          <li>武汉大学 2024—2025 学年学生会未来学院优秀学员。</li>
          <li>武汉大学 2025—2026 学年学生会未来学院优秀职委。</li>
          <li>武汉大学未来学院结业证书。</li>
          <li>武汉大学 2025 年度社会实践活动先进个人。</li>
          <li>参与协助制作《他的鸽》学生原创微纪录片在微信视频号发布，荣获武汉大学新闻与传播学院广播电视学系 2024 级「珈斯卡」最佳作品。</li>
        </ul>
      </section>""",
    },
    "photo": {
        "no": "06", "en": "PHOTO", "title": "摄影辑录",
        "lede": "《黑白之梦》是一组持续拍摄的黑白习作，五个篇章 50 张；彩色作品另作一辑 10 张。",
        "body": photo_body(),
        "tabs": '''
      <nav class="subtabs" role="tablist">
        <button class="tab is-on" data-tab="bw" type="button">黑白之梦 <b>%d</b></button>
        <button class="tab" data-tab="color" type="button">彩色 <b>%d</b></button>
      </nav>''' % (len(PHOTOS["photos"]), len(COLORS["photos"])),
    },
}

for slug, page in PAGES.items():
    io.open(os.path.join(OUT, slug + ".html"), "w", encoding="utf-8").write(SHELL.format(**page))
    print("wrote", slug)
