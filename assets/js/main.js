/* ============================================================
   叶吴承 · 个人网站 交互脚本
   文案全部来自 config.js，本文件只负责渲染与交互。
   原生 JavaScript，无依赖。
   ============================================================ */
(function () {
  "use strict";

  var SITE = window.SITE || {};
  /* 子目录页面用 <html data-base="../"> 指定相对前缀 */
  var BASE = document.documentElement.getAttribute("data-base") || "";
  var PAGE = (location.pathname.replace(/\\/g, "/").split("/").pop() || "index.html");
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getPath(p) {
    return p.split(".").reduce(function (a, k) { return a == null ? undefined : a[k]; }, SITE);
  }

  /* ---------------- 主题 ---------------- */
  var THEME_KEY = "ye-wucheng-theme";

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "dark" ? "#121210" : "#f3f2ee");
    var label = $("#themeLabel");
    if (label) label.textContent = t === "dark" ? "Dark" : "Light";
    var btn = $("#themeToggle");
    if (btn) btn.setAttribute("aria-label", t === "dark" ? "切换到浅色主题" : "切换到深色主题");
  }

  function initTheme() {
    applyTheme("light");
  }

  /* ---------------- 文本绑定 ---------------- */
  function bindText() {
    $$("[data-bind]").forEach(function (n) {
      var v = getPath(n.getAttribute("data-bind"));
      if (typeof v === "string" && v.trim()) n.textContent = v;
    });

    var meta = SITE.meta || {};
    var pageTitle = document.body ? document.body.getAttribute("data-title") : "";
    if (pageTitle) {
      document.title = pageTitle + " — " + (SITE.person ? SITE.person.name : "");
    } else if (meta.title) {
      document.title = meta.title;
    }
    if (meta.title) {
      var ogT = $('meta[property="og:title"]');
      if (ogT) ogT.setAttribute("content", document.title);
    }
    if (meta.description) {
      var d = $('meta[name="description"]');
      if (d) d.setAttribute("content", meta.description);
      var ogD = $('meta[property="og:description"]');
      if (ogD) ogD.setAttribute("content", meta.description);
    }
    var y = String(new Date().getFullYear());
    ["#heroYear", "#footYear"].forEach(function (sel) {
      var n = $(sel);
      if (n) n.textContent = y;
    });
  }

  /* ---------------- 导航 ---------------- */
  function initNav() {
    var list = $("#navList");
    var nav = (SITE.nav || []).slice();
    if (list) {
      nav.forEach(function (item, i) {
        var li = el("li");
        var a = el(
          "a",
          "",
          '<span class="nav-no">' + String(i + 1).padStart(2, "0") + "</span>" +
            "<span>" + esc(item.zh) + "</span>" +
            '<span class="nav-en">' + esc(item.en) + "</span>"
        );
        a.href = BASE + (item.href || "#" + item.id);
        a.setAttribute("data-nav", "");
        li.appendChild(a);
        list.appendChild(li);
      });
    }

    var meta = $("#topbarMeta");
    if (meta) meta.textContent = "Index 01—" + String(nav.length).padStart(2, "0");

    var topbar = $("#topbar");
    var bar = $("#progressBar");
    var links = $$("[data-nav]");
    var isDeck = !!document.getElementById("deck") || !!document.getElementById("wall");

    function onScroll() {
      var y = window.scrollY || window.pageYOffset;
      if (topbar) topbar.classList.toggle("is-scrolled", y > 8);

      var h = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) bar.style.width = (h > 0 ? Math.min(100, (y / h) * 100) : 0) + "%";

      var probe = window.innerHeight * 0.3;
      var active = null;
      $$("[data-sec]").forEach(function (sec) {
        var r = sec.getBoundingClientRect();
        if (r.top <= probe && r.bottom > probe) active = sec.id;
      });
      $$(".menu a").forEach(function (a) {
        /* 幻灯片首页由 slides.js 负责高亮，这里跳过，避免「摄影」等页面链接被误判 */
        if (isDeck) return;
        var href = a.getAttribute("href") || "";
        var parts = href.split("#");
        var hash = parts[1] || "";
        /* 比较解析后的完整路径，避免子目录里的 index.html 与首页同名而误判 */
        var target;
        try {
          target = new URL(a.href, location.href);
        } catch (err) {
          target = null;
        }
        var samePage = target
          ? target.pathname === location.pathname
          : (parts[0].split("/").pop() || "index.html") === PAGE;

        /* 二级页面（如 photography/color.html）高亮其父栏目（photography/index.html） */
        var parentMatch = false;
        if (target && !parts[1] && !samePage) {
          var curDir = location.pathname.replace(/[^/]+$/, "");
          var tgtDir = target.pathname.replace(/[^/]+$/, "");
          parentMatch = tgtDir === curDir && /\/index\.html$/.test(target.pathname);
        }

        if (!parts[1]) {
          a.classList.toggle("is-active", samePage || parentMatch);
        } else {
          a.classList.toggle("is-active", samePage && hash === active);
        }
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();

    /* 移动端菜单 */
    var burger = $("#burger");
    var menu = $("#menu");

    function closeMenu() {
      if (!menu) return;
      menu.classList.remove("open");
      if (burger) burger.setAttribute("aria-expanded", "false");
      document.body.classList.remove("locked");
    }

    if (burger && menu) {
      burger.addEventListener("click", function () {
        var open = menu.classList.toggle("open");
        burger.setAttribute("aria-expanded", open ? "true" : "false");
        document.body.classList.toggle("locked", open);
      });
    }
    links.forEach(function (a) { a.addEventListener("click", closeMenu); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
    window.addEventListener("resize", function () { if (window.innerWidth > 900) closeMenu(); });
  }

  /* ---------------- 首屏信息表 ---------------- */
  function initHero() {
    var dl = $("#heroFacts");
    if (!dl) return;
    (SITE.person && SITE.person.facts ? SITE.person.facts : []).forEach(function (f) {
      var row = el("div");
      row.innerHTML = "<dt>" + esc(f.k) + "</dt><dd>" + esc(f.v) + "</dd>";
      dl.appendChild(row);
    });
  }

  /* ---------------- 关于 ---------------- */
  function initAbout() {
    var about = SITE.about || {};
    var title = $("#aboutTitle");
    if (title && about.title) title.textContent = about.title;
    var en = $("#aboutEn");
    if (en && about.kicker) en.textContent = about.kicker;
    var lead = $("#aboutLead");
    if (lead && about.lead) lead.textContent = about.lead;

    var text = $("#aboutText");
    if (text) {
      (about.paragraphs || []).forEach(function (p) {
        text.appendChild(el("p", "", esc(p)));
      });
    }
    var facts = $("#aboutFacts");
    if (facts) {
      (about.facts || []).forEach(function (f) {
        var row = el("div");
        row.innerHTML = "<dt>" + esc(f.k) + "</dt><dd>" + esc(f.v) + "</dd>";
        facts.appendChild(row);
      });
    }
  }

  /* ---------------- 通用手风琴 ---------------- */
  function bindAccordion(head, body, openedClass) {
    head.addEventListener("click", function () {
      var isOpen = head.getAttribute("aria-expanded") === "true";
      head.setAttribute("aria-expanded", isOpen ? "false" : "true");
      var box = head.parentNode;
      box.classList.toggle(openedClass, !isOpen);
      /* 同时只保留一个展开 */
      var siblings = box.parentNode ? box.parentNode.children : [];
      Array.prototype.forEach.call(siblings, function (sib) {
        if (sib === box) return;
        if (!sib.classList.contains(openedClass)) return;
        sib.classList.remove(openedClass);
        var b = sib.querySelector("[aria-expanded='true']");
        if (b) b.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---------------- 经历（分组渲染） ---------------- */
  function initExperience() {
    var wrap = $("#expRows");
    if (!wrap) return;

    var first = true;

    (SITE.experience || []).forEach(function (group) {
      /* 兼容旧的扁平数组写法 */
      var g = group.items ? group : { group: "经历", en: "Experience", note: "", items: [group] };

      var block = el("section", "exp-group");
      block.setAttribute("data-reveal", "");

      var head = el("header", "exp-group-head");
      head.innerHTML =
        '<h3 class="exp-group-title">' + esc(g.group) + "</h3>" +
        '<span class="exp-group-en">' + esc(g.en || "") + "</span>" +
        (g.note ? '<p class="exp-group-note">' + esc(g.note) + "</p>" : "");
      block.appendChild(head);

      var rows = el("div", "rows");
      g.items.forEach(function (item) {
        var row = el("article", "row");
        var isOpen = first;
        first = false;

        row.innerHTML =
          '<button class="row-head" type="button" aria-expanded="' + (isOpen ? "true" : "false") + '">' +
          '<span class="row-period">' + esc(item.period) + "</span>" +
          '<span class="row-main">' +
          '<span class="row-org">' + esc(item.org) + "</span>" +
          '<span class="row-role">' + esc(item.role) + "</span>" +
          /* 类型与组名重复时不显示，避免「实习 / 实习」 */
          (item.type && item.type !== g.group
            ? '<span class="row-type">' + esc(item.type) + "</span>"
            : "") +
          "</span>" +
          '<span class="row-toggle" aria-hidden="true"></span>' +
          "</button>" +
          '<div class="row-body"><div><ul class="row-bullets">' +
          (item.bullets || []).map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") +
          "</ul></div></div>";

        if (isOpen) row.classList.add("open");

        bindAccordion($(".row-head", row), $(".row-body", row), "open");
        rows.appendChild(row);
      });

      block.appendChild(rows);
      wrap.appendChild(block);
    });
  }

  /* ---------------- 文字 ---------------- */
  function initWriting() {
    var list = $("#writingList");
    if (!list) return;
    var data = SITE.writing || {};

    var lead = $("#writingLead");
    if (lead && data.lead) lead.textContent = data.lead;

    var count = $("#writeCount");
    if (count) count.textContent = (data.items || []).length + " 篇已收录";

    (data.items || []).forEach(function (item) {
      var li = el("li", "write-item");
      li.innerHTML =
        '<span class="write-index">' + esc(item.index || "") + "</span>" +
        "<div class=\"write-main\">" +
        "<h3 class=\"write-title\"><a href=\"" + esc(item.href) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" +
        esc(item.title) + '<span class="write-arrow" aria-hidden="true">↗</span></a></h3>' +
        '<p class="write-meta">' + esc(item.venue) + " · " + esc(item.role) + " · " + esc(item.date) + "</p>" +
        (item.desc ? '<p class="write-desc">' + esc(item.desc) + "</p>" : "") +
        "</div>";
      list.appendChild(li);
    });

    var pending = $("#writingPending");
    if (pending && data.pending) pending.textContent = data.pending;

    var roles = $("#writingRoles");
    if (roles) {
      (data.roles || []).forEach(function (r) {
        var row = el("div");
        row.innerHTML = "<dt>" + esc(r.title) + "</dt><dd>" + esc(r.text) + "</dd>";
        roles.appendChild(row);
      });
    }
  }

  /* ---------------- 项目 ---------------- */
  function initProjects() {
    var wrap = $("#workRows");
    if (!wrap) return;

    (SITE.projects || []).forEach(function (item, i) {
      var box = el("article", "work");
      if (i === 0) box.classList.add("open");

      box.innerHTML =
        '<div class="work-head">' +
        '<span class="work-index">' + esc(item.index || "") + "</span>" +
        '<div class="work-main">' +
        '<h3 class="work-title">' + esc(item.title) + "</h3>" +
        '<p class="work-sub">' + esc(item.subtitle || "") + "</p>" +
        '<div class="work-tags">' +
        (item.tags || []).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") +
        "</div></div>" +
        '<div class="work-side">' +
        '<span class="work-year">' + esc(item.year || "") + "</span>" +
        '<button class="expand" type="button" aria-expanded="false" aria-label="展开 ' + esc(item.title) + ' 详情"></button>' +
        '<span class="work-status">' + esc(item.status || "") + "</span>" +
        "</div></div>" +
        '<div class="work-body"><div><div class="work-detail">' +
        '<div class="work-detail-inner">' +
        '<ul class="work-bullets">' +
        (item.bullets || []).map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") +
        "</ul>" +
        (item.note ? '<p class="work-note">' + esc(item.note) + "</p>" : "") +
        (item.page ? '<a class="work-link" href="' + BASE + esc(item.page) + '">查看完整项目 →</a>' : "") +
        "</div></div></div></div>";

      var btn = $(".expand", box);
      btn.setAttribute("aria-expanded", i === 0 ? "true" : "false");
      btn.addEventListener("click", function () {
        var open = box.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      wrap.appendChild(box);
    });
  }

  /* ---------------- 技能（横向分组，留白更松） ---------------- */
  function initSkills() {
    var wrap = $("#skillCols");
    if (!wrap) return;
    (SITE.skills || []).forEach(function (g) {
      var row = el("div", "skill-row");
      row.setAttribute("data-reveal", "");
      row.innerHTML =
        '<div class="skill-label"><h3>' + esc(g.label) + "</h3><span>" + esc(g.en || "") + "</span></div>" +
        '<ul class="skill-items">' +
        (g.items || []).map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") +
        "</ul>";
      wrap.appendChild(row);
    });
  }

  /* ---------------- 荣誉与兴趣 ---------------- */
  function initHonors() {
    var list = $("#honorList");
    if (list) {
      (SITE.honors || []).forEach(function (h) {
        var li = el("li");
        li.innerHTML =
          '<span class="honor-year">' + esc(h.year || "") + "</span>" +
          "<div><span class=\"honor-title\">" + esc(h.title) + "</span>" +
          (h.note ? '<span class="honor-note">' + esc(h.note) + "</span>" : "") +
          "</div>";
        list.appendChild(li);
      });
    }

    var ints = $("#interestList");
    if (ints) {
      (SITE.interests || []).forEach(function (name) {
        ints.appendChild(el("li", "", esc(name)));
      });
    }
  }

  /* ---------------- 联系 ---------------- */
  var toastTimer;

  function toast(msg) {
    var n = $("#toast");
    if (!n) return;
    n.textContent = msg;
    n.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { n.classList.remove("on"); }, 2000);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error("fail"));
      } catch (e) { reject(e); }
    });
  }

  function initContact() {
    var person = SITE.person || {};
    var contact = SITE.contact || {};

    var intro = $("#contactIntro");
    if (intro && contact.intro) intro.textContent = contact.intro;
    var note = $("#contactNote");
    if (note && contact.note) note.textContent = contact.note;

    var mail = $("#mailLink");
    if (mail && person.email) {
      mail.textContent = person.email;
      mail.href = "mailto:" + person.email;
    }

    var meta = $("#contactMeta");
    if (meta) {
      var rows = [
        { k: "邮箱", v: person.email, href: "mailto:" + person.email },
        { k: "院校", v: "武汉大学 · 网络传播系" },
        { k: "状态", v: person.status },
      ];
      if (person.showPhone && person.phone) {
        rows.splice(1, 0, { k: "电话", v: person.phone, href: "tel:" + person.phone });
      }
      rows.forEach(function (r) {
        if (!r.v) return;
        var row = el("div");
        var val = r.href
          ? '<a href="' + esc(r.href) + '">' + esc(r.v) + "</a>"
          : esc(r.v);
        row.innerHTML = "<dt>" + esc(r.k) + "</dt><dd>" + val + "</dd>";
        meta.appendChild(row);
      });
    }

    var btn = $("#copyMail");
    if (btn) {
      btn.addEventListener("click", function () {
        copyText(person.email || "")
          .then(function () {
            var label = $("#copyLabel");
            var old = label ? label.textContent : "";
            btn.classList.add("done");
            if (label) label.textContent = "已复制";
            toast("邮箱已复制到剪贴板");
            setTimeout(function () {
              btn.classList.remove("done");
              if (label) label.textContent = old;
            }, 1800);
          })
          .catch(function () { toast("复制失败，请手动选中邮箱"); });
      });
    }
  }

  /* ---------------- 滚动入场 ---------------- */
  function initReveal() {
    /* 区块头与重点块做轻微淡入，首屏保持立即可见以保证首屏速度 */
    $$(".sec-head, .sec-lead, .about-body, .rows, .works, .skills, .honor-list, .interests, .contact-grid")
      .forEach(function (n) { n.setAttribute("data-reveal", ""); });

    var nodes = $$("[data-reveal]");
    if (!nodes.length) return;
    if (reduced || !("IntersectionObserver" in window)) {
      nodes.forEach(function (n) { n.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    nodes.forEach(function (n) { io.observe(n); });
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    initTheme();
    bindText();
    initNav();
    initHero();
    initAbout();
    initExperience();
    initProjects();
    initSkills();
    initHonors();
    initWriting();
    initContact();
    initReveal();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();

