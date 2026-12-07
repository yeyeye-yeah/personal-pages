/* ============================================================
   3D 棋盘（three.js）— 亮色 / 黑白棋盘 / 米白棋子
   - 无限棋盘：地面按世界坐标铺格子，拖动平移
   - 多枚棋子成组复用，随视角平移到最近的一圈，永远有新的出现
   - 光扫到哪里，哪里的棋子才浮现
   - 点棋子：倒下，镜头飞过去，倒下的棋子留在数据面板左侧
   ============================================================ */
/* global THREE */
(function () {
  "use strict";

  const PAPER = 0xf4f2ea;   // 页面底色
  const INK = new THREE.Color("#14140f");
  const CREAM = new THREE.Color("#f3e7c8"); // 米白棋子
  const PAPER_C = new THREE.Color("#fbf9f2");

  const canvas = document.getElementById("gl");
  const stage = document.getElementById("stage");
  const labelLayer = document.getElementById("labels");
  const room = document.getElementById("room");
  const sheet = document.getElementById("sheet");
  const scrim = document.getElementById("scrim");
  const legend = document.getElementById("mobileLegend");

  /* ---------- 七个板块（中心 3×3） ---------- */
  const SLOTS = [
    { id: 1, key: "king", col: 4, rank: 4, en: "PROFILE", zh: "基本信息", tpl: "tpl-01", slug: "profile" },
    { id: 2, key: "knight", col: 3, rank: 3, en: "INTERNSHIP", zh: "实习经验", tpl: "tpl-02", slug: "internship" },
    { id: 3, key: "bishop", col: 5, rank: 3, en: "CAMPUS", zh: "校内任职", tpl: "tpl-03", slug: "campus" },
    { id: 4, key: "rook", col: 3, rank: 5, en: "PROJECTS", zh: "项目经历", tpl: "tpl-04", slug: "projects" },
    { id: 5, key: "queen", col: 5, rank: 5, en: "SKILLS", zh: "技能与荣誉", tpl: "tpl-05", slug: "skills" },
    { id: 6, key: "pawn", col: 4, rank: 6, en: "PHOTO", zh: "摄影辑录", tpl: "tpl-06", slug: "photo" },
    { id: 7, key: "dragon", col: 6, rank: 4, rotY: 0.85, en: "GAMES", zh: "游戏经历", tpl: "tpl-07", slug: "games" },
  ];

  /* 平铺周期与范围：拖到哪，最近一圈的组都会被复用 */
  const TILE = 7;
  const TILE_RANGE = [-1, 0, 1];

  const squareToWorld = (col, rank) => new THREE.Vector3(col - 3.5, 0, 3.5 - rank);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.setPixelRatio(1);
  renderer.setClearColor(PAPER, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(PAPER, 0.022);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);

  const CAM_AZ = Math.PI / 4;
  const CAM_EL = (46 * Math.PI) / 180;
  const CAM_DIR = new THREE.Vector3(
    Math.cos(CAM_EL) * Math.sin(CAM_AZ),
    Math.sin(CAM_EL),
    Math.cos(CAM_EL) * Math.cos(CAM_AZ)
  ).normalize();

  const CAM_HOME = new THREE.Vector3();
  const LOOK_HOME = new THREE.Vector3(0, 0.15, 0);
  const UP = new THREE.Vector3(0, 1, 0);
  const RIGHT = new THREE.Vector3().crossVectors(CAM_DIR, UP).normalize();
  const SCREEN_RIGHT = RIGHT.clone().negate();

  function homeCameraFor(aspect, out) {
    const fov = (camera.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(fov / 2) * aspect);
    const needWidth = aspect < 1 ? 9.6 : 9.0;
    const dist = Math.max(8, needWidth / 2 / Math.tan(hfov / 2));
    out.copy(CAM_DIR).multiplyScalar(dist);
    return dist;
  }

  /* ---------- 着色器：黑白棋盘 + 米白棋子 ---------- */
  const VERT = /* glsl */ `
    varying vec3 vN;
    varying vec3 vW;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const FRAG = /* glsl */ `
    precision highp float;
    uniform vec3 uPiece;
    uniform vec3 uPaper;
    uniform vec3 uInk;
    uniform float uDim;
    uniform float uFade;
    uniform float uReveal;
    uniform float uOpacity;
    uniform float uKind;
    uniform float uSpotOn;
    uniform vec2 uSpotC;
    uniform float uSpotR;
    varying vec3 vN;
    varying vec3 vW;

    float bayer2(vec2 a) {
      a = mod(floor(a), 2.0);
      return a.x * 0.5 + a.y * 0.75 - a.x * a.y;
    }
    float bayer8(vec2 a) {
      return bayer2(0.25 * a) * 0.0625 + bayer2(0.5 * a) * 0.25 + bayer2(a);
    }
    float quant(float v, float bn) {
      float levels = 5.0;
      return floor(clamp(v, 0.0, 1.0) * levels + bn) / levels;
    }

    void main() {
      vec2 dc = gl_FragCoord.xy;
      float bn = bayer8(dc);

      if (uFade > 0.001 && bn < uFade * 0.98) discard;
      if (uReveal < 0.999 && bn > uReveal) discard;

      vec3 n = normalize(vN);
      vec3 L = normalize(vec3(-0.45, 0.95, 0.5));
      vec3 V = normalize(cameraPosition - vW);
      float diff = max(dot(n, L), 0.0);
      float rim = pow(1.0 - max(dot(n, V), 0.0), 2.2);

      vec3 col;

      if (uKind > 0.5) {
        // 棋盘：黑格 / 白格
        float cx = floor(vW.x + 4.0);
        float cz = floor(vW.z + 4.0);
        float chk = mod(cx + cz, 2.0);
        vec3 base = mix(uInk, uPaper, chk);
        float shade = mix(0.86, 1.0, diff);
        float light = 1.0;
        if (uSpotOn > 0.5) {
          float d = length(vW.xz - uSpotC);
          light = mix(0.62, 1.0, smoothstep(uSpotR, uSpotR * 0.25, d));
        }
        col = base * shade * light;
      } else {
        // 棋子：米白，边缘压深，浅底上也立得住
        float lambert = 0.42 + 0.7 * diff;
        col = uPiece * lambert;
        col = mix(col, uInk * 0.55, rim * 0.95);
      }

      col *= uDim;

      // 量化 + 抖动，保留像素质感
      float g = dot(col, vec3(0.299, 0.587, 0.114));
      float q = quant(g, bn);
      col = col * (q / max(g, 1e-4));

      gl_FragColor = vec4(col, uOpacity);
    }
  `;

  function makeMaterial(kind, dim) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uPiece: { value: CREAM.clone() },
        uPaper: { value: PAPER_C.clone() },
        uInk: { value: INK.clone() },
        uDim: { value: dim == null ? 1 : dim },
        uFade: { value: 0 },
        uReveal: { value: kind > 0.5 ? 1 : 0 },
        uOpacity: { value: 1 },
        uKind: { value: kind },
        uSpotOn: { value: 1 },
        uSpotC: { value: new THREE.Vector2(0, 0) },
        uSpotR: { value: 5 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
    });
  }

  /* ---------- 状态 ---------- */
  const state = {
    pieces: [],
    tiles: [],
    centerGroup: null,
    board: null,
    pan: new THREE.Vector3(),
    focus: null,
    camFrom: new THREE.Vector3(),
    camTo: new THREE.Vector3(),
    lookFrom: new THREE.Vector3(),
    lookTo: new THREE.Vector3(),
    lookNow: new THREE.Vector3(0, 0.15, 0),
    camT: 1,
    spot: { c: new THREE.Vector2(0, 0), r: 5 },
    spotMats: [],
    pointerTarget: new THREE.Vector2(0, 0),
    hasPointer: false,
    pending: null,
    focusDrag: false,
  };

  function geometryFrom(entry) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(entry.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(entry.nrm, 3));
    g.setIndex(entry.idx);
    g.computeBoundingSphere();
    return g;
  }

  const geoCache = {};
  function pieceGeometry(key) {
    if (!geoCache[key]) geoCache[key] = geometryFrom(window.CHESS_GEO.pieces[key]);
    return geoCache[key];
  }

  /* 棋子脚下的接触阴影：让米白棋子落在白格上也站得住 */
  const shadowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.15, d) * 0.34;
        gl_FragColor = vec4(0.07, 0.07, 0.05, a);
      }
    `,
  });
  const shadowGeo = new THREE.PlaneGeometry(0.92, 0.92);

  /* ---------- 建场景 ---------- */
  function buildScene() {
    const boardMat = makeMaterial(1, 1);
    boardMat.uniforms.uSpotC.value = state.spot.c;
    boardMat.uniforms.uSpotR.value = state.spot.r;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 1, 1), boardMat);
    board.rotation.x = -Math.PI / 2;
    scene.add(board);
    state.board = board;
    state.spotMats.push(boardMat);

    TILE_RANGE.forEach(function (tx) {
      TILE_RANGE.forEach(function (tz) {
        const group = new THREE.Group();
        group.userData.tx = tx;
        group.userData.tz = tz;
        const isCenter = tx === 0 && tz === 0;

        SLOTS.forEach(function (slot) {
          const mat = makeMaterial(0, isCenter ? 1 : 0.94);
          mat.uniforms.uSpotC.value = state.spot.c;
          mat.uniforms.uSpotR.value = state.spot.r;
          if (!isCenter) mat.uniforms.uSpotOn.value = 0;
          state.spotMats.push(mat);

          const mesh = new THREE.Mesh(pieceGeometry(slot.key), mat);
          mesh.rotation.y = slot.rotY !== undefined ? slot.rotY : slot.key === "knight" ? -0.6 : 0;
          mesh.rotation.order = "ZYX";
          const baseRotY = mesh.rotation.y;
          mesh.scale.setScalar(1.3);

          const pivot = new THREE.Group();
          pivot.position.copy(squareToWorld(slot.col, slot.rank));
          pivot.add(mesh);

          const shadow = new THREE.Mesh(shadowGeo, shadowMat);
          shadow.rotation.x = -Math.PI / 2;
          shadow.position.y = 0.006;
          pivot.add(shadow);

          group.add(pivot);

          if (isCenter) {
            state.pieces.push({
              slot, mesh, mat, pivot, group, baseRotY,
              fallen: false, fallT: 0, fallDir: 1, fade: 0, fadeTarget: 0, reveal: 0, lift: 0, snap: null, dragging: false,
            });
          } else {
            state.tiles.push({ group, mat, pivot, mesh });
          }
        });

        group.position.set(tx * TILE, 0, tz * TILE);
        scene.add(group);

        if (isCenter) {
          state.centerGroup = group;
          state.pieces.forEach(function (p) { p.group = group; });
        }
      });
    });

    state.pieces.forEach(function (p) {
      const el = document.createElement("div");
      el.className = "tag";
      el.innerHTML =
        '<span class="en">' + p.slot.en + "</span>" +
        '<span class="zh">' + p.slot.zh + "</span>";
      labelLayer.appendChild(el);
      p.el = el;
    });
  }

  /* 平铺：把每组放到离视角最近的一圈 */
  function layoutTiles() {
    const bx = Math.round(state.pan.x / TILE) * TILE;
    const bz = Math.round(state.pan.z / TILE) * TILE;

    state.tiles.forEach(function (t) {
      t.group.position.set(
        bx + t.group.userData.tx * TILE,
        0,
        bz + t.group.userData.tz * TILE
      );
    });
    if (state.centerGroup) state.centerGroup.position.set(bx, 0, bz);
  }

  /* ---------- 尺寸 ---------- */
  let viewW = 1;
  let viewH = 1;

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    renderer.setSize(
      Math.max(1, Math.round(viewW * 0.66)),
      Math.max(1, Math.round(viewH * 0.66)),
      false
    );
    camera.aspect = viewW / viewH;
    camera.updateProjectionMatrix();
    homeCameraFor(camera.aspect, CAM_HOME);
    if (!state.focus) goHome(false);
  }

  function homePosition(out) { return out.copy(CAM_HOME).add(state.pan); }
  function homeLook(out) { return out.copy(LOOK_HOME).add(state.pan); }

  function goHome(animate) {
    homePosition(state.camTo);
    homeLook(state.lookTo);
    if (!animate) {
      state.camFrom.copy(state.camTo);
      state.lookFrom.copy(state.lookTo);
      state.lookNow.copy(state.lookTo);
      state.camT = 1;
      camera.position.copy(state.camTo);
      camera.lookAt(state.lookNow);
    } else {
      state.camFrom.copy(camera.position);
      state.lookFrom.copy(state.lookNow);
      state.camT = 0;
    }
    layoutTiles();
  }

  function focusCamera(piece) {
    const target = piece.pivot.getWorldPosition(new THREE.Vector3());
    target.y = 0.3;

    const dist = Math.max(4.6, CAM_HOME.length() * 0.55);
    const pos = target.clone().add(CAM_DIR.clone().multiplyScalar(dist));

    const halfH = dist * Math.tan((camera.fov * Math.PI) / 360);
    const halfW = halfH * camera.aspect;
    const shift = halfW * (camera.aspect > 1.2 ? 0.68 : 0.34);

    state.camFrom.copy(camera.position);
    state.lookFrom.copy(state.lookNow);
    state.camTo.copy(pos).add(SCREEN_RIGHT.clone().multiplyScalar(shift));
    state.lookTo.copy(target).add(SCREEN_RIGHT.clone().multiplyScalar(shift));
    state.camT = 0;
  }


  /* ---------- 每枚棋子的简介（详情在 pages/ 里） ---------- */
  const SUMMARY = {
    profile: {
      rows: [
        ["姓名", "叶吴承"],
        ["学历", "本科"],
        ["专业", "网络传播系"],
        ["主修课程", "传播学研究方法、传播理论、数据科学导论、媒介经济学、公共关系学、媒介经营与管理、新媒体内容生产与分发、摄影技术"],
      ],
    },
    internship: {
      rows: [
        ["公司", "生根餐饮管理（上海）有限公司"],
        ["时间", "2025.07 — 2025.09"],
      ],
    },
    campus: {
      rows: [
        ["任职一", "校学生会新闻宣传部 · 微信公众号组 成员"],
        ["时间", "2024.09 — 2025.06"],
        ["任职二", "校学生会新闻宣传部 · 发展与改革组 职能组委员"],
        ["时间", "2025.08 — 2026.06"],
      ],
    },
    projects: {
      rows: [
        ["项目一", "人生主题卡牌肉鸽（Unity · 三人团队）"],
        ["状态", "开发中，已有 demo"],
        ["项目二", "《明日方舟》周年活动周期与二创流量关联分析"],
        ["时间", "2026 · 课程大作业"],
        ["项目三", "共同声明：危机与共识（回合制策略模拟）"],
        ["状态", "可运行白模"],
      ],
    },
    skills: {
      rows: [
        ["技能", "英语六级 631 分 等"],
        ["荣誉", "第 17 届全国大学生广告艺术大赛湖北赛区优秀奖 等"],
      ],
    },
    photo: {
      rows: [
        ["黑白之梦", "50 张 · 五个篇章"],
        ["彩色", "10 张"],
      ],
    },
    games: {
      rows: [
        ["总量", "23 款 / 系列"],
        ["长期在玩", "明日方舟（2000+ 天全勤）、三角洲行动、炉石传说"],
        ["沉淀", "彩虹六号 1000+ 小时、泰拉瑞亚本体 300+ 小时、tML 150+ 小时"],
      ],
    },
  };

  /* ---------- 面板 ---------- */
  function openPanel(piece) {
    const info = SUMMARY[piece.slot.slug];
    if (!info) return;

    sheet.innerHTML =
      '<button class="sheet-close" type="button" aria-label="收起">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>' +
      '<p class="sheet-kicker">' + ('0' + piece.slot.id).slice(-2) + " / " + piece.slot.en + "</p>" +
      '<h2 class="sheet-title">' + piece.slot.zh + "</h2>" +
      '<div class="sheet-rule"></div>' +
      '<dl class="sheet-meta">' +
      info.rows.map(function (r) {
        var big = r[0].indexOf("项目") === 0 || r[0].indexOf("任职") === 0;
        var group = r[0].indexOf("项目") === 0 || r[0].indexOf("任职") === 0;
        return '<div' + (group ? ' class="row-group"' : "") + "><dt" + (big ? ' class="dt-strong"' : "") + ">" + r[0] + "</dt><dd>" + r[1] + "</dd></div>";
      }).join("") +
      "</dl>" +
      '<a class="sheet-link" href="pages/' + piece.slot.slug + '.html">查看详情 →</a>';
      '';

    const btn = sheet.querySelector(".sheet-close");
    if (btn) btn.addEventListener("click", closeAll);
    sheet.scrollTop = 0;
    sheet.setAttribute("aria-hidden", "false");
    sheet.style.transition = "none";
    sheet.style.opacity = "1";
    sheet.style.transform = "scale(1) translateY(0)";
    sheet.style.pointerEvents = "auto";
    const darkMode = document.documentElement.getAttribute("data-theme") === "dark";
    sheet.style.background = darkMode ? "#101715" : "#fbf9f2";
    sheet.style.borderColor = darkMode ? "rgba(230,242,236,0.35)" : "#14140f";
    sheet.style.zIndex = "40";
    if (stage) {
      stage.style.zIndex = "0";
      stage.style.filter = "none";
    }
  }

  function enterFocus(piece) {
    state.focus = piece;
    document.body.classList.add("focus");
    room.classList.add("focus");
    if (scrim) {
      scrim.style.opacity = "1";
      scrim.style.pointerEvents = "none";
    }
    state.pieces.forEach(function (p) { p.fadeTarget = p === piece ? 0 : 1; });
    state.tiles.forEach(function (t) { t.mat.uniforms.uFade.value = 1; });

    const w = piece.pivot.getWorldPosition(new THREE.Vector3());
    state.spot.c.set(w.x, w.z);
    state.spot.r = 3.0;

    focusCamera(piece);
    openPanel(piece);
  }

  /* 等棋子完全倒下再开面板 */
  let focusTimer = null;

  function focusAfter(piece) {
    state.pending = piece;
    state.pendingUntil = performance.now() + 1200;
    clearTimeout(focusTimer);
    /* 轮询等待完全倒下（不依赖 rAF），倒下完成才开面板 */
    (function waitFall() {
      focusTimer = setTimeout(function () {
        if (!state.pending || state.focus) return;
        if (state.pending.fallT >= 0.98 || performance.now() > state.pendingUntil) {
          const finished = state.pending;
          state.pending = null;
          enterFocus(finished);
        } else {
          waitFall();
        }
      }, 80);
    })();
  }

  function leaveFocus() {
    state.pending = null;
    clearTimeout(focusTimer);
    state.focus = null;
    document.body.classList.remove("focus");
    room.classList.remove("focus");
    if (scrim) {
      scrim.style.opacity = "0";
      scrim.style.pointerEvents = "none";
    }
    state.pieces.forEach(function (p) { p.fadeTarget = 0; });
    state.tiles.forEach(function (t) { t.mat.uniforms.uFade.value = 0; });
    state.spot.r = 5;
    if (stage) {
      stage.style.zIndex = "";
      stage.style.filter = "";
    }
    sheet.style.transition = "none";
    sheet.style.opacity = "0";
    sheet.style.transform = "scale(0.94) translateY(10px)";
    sheet.style.pointerEvents = "none";
    sheet.setAttribute("aria-hidden", "true");
    goHome(true);
  }

  function topple(piece) {
    if (!piece.fallen) {
      piece.fallen = true;
      piece.fallT = 0;
      piece.fallDir = 1;
    }
  }
  function stand(piece) {
    if (piece.fallen) {
      piece.fallen = false;
      piece.fallT = 0;
    }
  }
  function closeAll() {
    state.pending = null;
    clearTimeout(focusTimer);
    state.pieces.forEach(function (p) { stand(p); });
    leaveFocus();
  }

  /* ---------- 拾取 ---------- */
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();

  function setRay(ev) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
  }

  function pickAny(ev) {
    setRay(ev);
    const list = state.pieces.filter(function (p) {
      /* 只有光已经照到的棋子可点（用指针落点算，不依赖动画帧） */
      const w = p.pivot.getWorldPosition(new THREE.Vector3());
      return Math.hypot(w.x - state.pointerTarget.x, w.z - state.pointerTarget.y) < 3.2;
    });
    if (!list.length) return null;
    const hits = raycaster.intersectObjects(
      list.map(function (p) { return p.mesh; }),
      false
    );
    if (!hits.length) return null;
    return list.find(function (p) { return p.mesh === hits[0].object; }) || null;
  }

  /* ---------- 拖动：拿起 → 跟随 → 落到最近的格子 ---------- */
  let dragging = null;
  let panning = false;
  let dragStart = { x: 0, y: 0 };
  let moved = false;
  let dragDir = 1;
  const panStart = new THREE.Vector3();
  const dragOffset = new THREE.Vector3();
  const want = new THREE.Vector3();
  const fwdVec = new THREE.Vector3().crossVectors(RIGHT, UP).normalize();

  /* 格子中心落在半整数上：-3.5, -2.5 … 3.5 */
  function snapToSquare(x, z) {
    return {
      x: Math.round(x - 0.5) + 0.5,
      z: Math.round(z - 0.5) + 0.5,
    };
  }

  canvas.addEventListener("pointerdown", function (ev) {
    if (ev.button !== 0) return;
    if (state.focus) {
      /* 聚焦时：按住拖动或单击，松手后立起并回到主视角 */
      state.focusDrag = true;
      dragStart = { x: ev.clientX, y: ev.clientY };
      canvas.setPointerCapture(ev.pointerId);
      canvas.style.cursor = "grabbing";
      return;
    }

    dragStart = { x: ev.clientX, y: ev.clientY };
    moved = false;
    const piece = pickAny(ev);

    if (piece) {
      ev.preventDefault();
      dragging = piece;
      piece.dragging = true;
      piece.peakLean = 0;
      piece.peakSign = 1;
      setRay(ev);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const w = piece.pivot.getWorldPosition(new THREE.Vector3());
        dragOffset.copy(w).sub(hitPoint);
      }
      canvas.style.cursor = "grabbing";
      canvas.setPointerCapture(ev.pointerId);
      return;
    }

    panning = true;
    panStart.copy(state.pan);
    canvas.style.cursor = "grabbing";
    canvas.setPointerCapture(ev.pointerId);
  });

  canvas.addEventListener("pointermove", function (ev) {
    setRay(ev);
    if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
      state.pointerTarget.set(hitPoint.x, hitPoint.z);
      state.hasPointer = true;
    }

    if (dragging) {
      const dx = ev.clientX - dragStart.x;
      const dy = ev.clientY - dragStart.y;
      if (Math.hypot(dx, dy) > 6) moved = true;
      dragDir = dx;
      /* 倾斜方向与最终的倒下方向一致（往右拖 → 往右倾） */
      dragging.dragLean = -Math.max(-1, Math.min(1, dx / 140));
      if (Math.abs(dragging.dragLean) > (dragging.peakLean || 0)) {
        dragging.peakLean = Math.abs(dragging.dragLean);
        dragging.peakSign = dragging.dragLean > 0 ? 1 : -1;
      }
      return;
    }

    if (panning) {
      const dx = ev.clientX - dragStart.x;
      const dy = ev.clientY - dragStart.y;
      /* 反向：往左拖，画面整体往右走 */
      state.pan.copy(panStart)
        .addScaledVector(RIGHT, dx * 0.016)
        .addScaledVector(fwdVec, dy * 0.016 * 1.6);
      goHome(false);
      return;
    }

    canvas.style.cursor = pickAny(ev) ? "grab" : "default";
  });

  function endPointer(ev) {
    if (state.focusDrag) {
      state.focusDrag = false;
      canvas.style.cursor = "default";
      closeAll();
      return;
    }
    if (dragging) {
      const piece = dragging;
      dragging = null;
      piece.dragging = false;
      canvas.style.cursor = "grab";

      /* 只点了一下、没有拖：直接倒 */
      const justClicked =
        Math.hypot(ev.clientX - dragStart.x, ev.clientY - dragStart.y) < 6 &&
        (piece.peakLean || 0) < 0.02;
      if (justClicked) {
        piece.fallDir = 1;
        topple(piece);
        focusAfter(piece);
        return;
      }

      /* 松手判定：倾斜要够大，且光标还在棋子附近，两者缺一不可 */
      const tilt = (piece.peakLean || 0) * 0.5; // 弧度
      const rectC = canvas.getBoundingClientRect();
      const sp = piece.pivot.getWorldPosition(new THREE.Vector3());
      sp.y += 0.5;
      sp.project(camera);
      const sxC = (sp.x * 0.5 + 0.5) * rectC.width + rectC.left;
      const syC = (-sp.y * 0.5 + 0.5) * rectC.height + rectC.top;
      const near = Math.hypot(ev.clientX - sxC, ev.clientY - syC) < 110;

      if (tilt < 0.22 || !near) {
        piece.dragLean = 0;
        return;
      }
      /* 倒下方向 = 倾斜方向 */
      piece.fallDir = piece.peakSign || -1;
      topple(piece);
      focusAfter(piece);
      return;
    }
    if (panning) {
      panning = false;
      canvas.style.cursor = "grab";
    }
  }

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", function () {
    dragging = null;
    panning = false;
  });

  canvas.addEventListener(
    "wheel",
    function (ev) {
      if (state.focus) return;
      ev.preventDefault();
      state.pan.addScaledVector(fwdVec, ev.deltaY * 0.006);
      state.pan.addScaledVector(RIGHT, ev.deltaX * 0.006);
      goHome(false);
    },
    { passive: false }
  );

  if (legend) {
    legend.addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-slot]");
      if (!btn) return;
      const id = Number(btn.getAttribute("data-slot"));
      const piece = state.pieces.find(function (p) { return p.slot.id === id; });
      if (!piece) return;
      piece.fallDir = 1;
      topple(piece);
      focusAfter(piece);
    });
  }

  if (scrim) scrim.addEventListener("click", closeAll);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeAll();
  });

  /* ---------- 每帧 ---------- */
  const tmp = new THREE.Vector3();
  let last = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    state.pieces.forEach(function (p) {
      const target = p.fallen ? 1 : 0;
      if (p.fallT !== target) {
        p.fallT += (target - p.fallT) * Math.min(1, dt * 10);
        if (Math.abs(target - p.fallT) < 0.01) p.fallT = target;
      }
      const t = p.fallT;
      /* 只有松手后才开始旋转 */
      p.lean = (p.lean || 0) + ((p.dragging ? (p.dragLean || 0) : 0) - (p.lean || 0)) * Math.min(1, dt * 14);
      p.mesh.rotation.z = t * (Math.PI / 2) * 0.96 * p.fallDir + p.lean * 0.5;

      /* 鼠标悬停：左右摇晃 + 轻微跃起 */
      const wantHop = state.hovered === p && !p.fallen && !state.focus ? 1 : 0;
      p.hop = (p.hop || 0) + (wantHop - (p.hop || 0)) * Math.min(1, dt * 10);
      const wob = Math.sin(now * 0.009) * 0.3 * p.hop;
      p.mesh.rotation.y = p.baseRotY + wob;
      /* 拿起时抬起来，松手落回格面 */
      p.lift = p.lift == null ? 0 : p.lift;
      const liftTarget = p.dragging ? 1 : 0;
      p.lift += (liftTarget - p.lift) * Math.min(1, dt * 14);

      /* 拖完吸附到最近的格子 */
      if (!p.dragging && p.snap) {
        const k = Math.min(1, dt * 16);
        p.pivot.position.x += (p.snap.x - p.pivot.position.x) * k;
        p.pivot.position.z += (p.snap.z - p.pivot.position.z) * k;
        if (Math.hypot(p.snap.x - p.pivot.position.x, p.snap.z - p.pivot.position.z) < 0.004) {
          p.pivot.position.x = p.snap.x;
          p.pivot.position.z = p.snap.z;
          p.snap = null;
        }
      }

      /* 跃起：悬停时循环弹跳，落地带一点压缩 */
      const phase = ((now % 900) / 900) * Math.PI;
      const hopY = Math.abs(Math.sin(phase)) * 0.22 * (p.hop || 0);
      p.mesh.position.y = Math.sin(t * Math.PI) * 0.18 + p.lift * 0.32 + hopY;
      const squash = 1 - Math.sin(phase) * 0.08 * (p.hop || 0);
      p.mesh.scale.set(1.3 * squash, 1.3, 1.3 * squash);

      p.fade += (p.fadeTarget - p.fade) * Math.min(1, dt * 6);
      p.mat.uniforms.uFade.value = p.fade;

      p.pivot.getWorldPosition(tmp);
      const d = Math.hypot(tmp.x - state.spot.c.x, tmp.z - state.spot.c.y);
      const r = 2.3;
      const tgt = state.focus === p ? 1 : Math.max(0, Math.min(1, (r - d) / 0.9));
      p.reveal += (tgt - p.reveal) * Math.min(1, dt * 7);
      p.mat.uniforms.uReveal.value = p.reveal;
    });

    /* 完全倒下（fallT 到位）才打开简介 */
    if (state.pending && !state.focus && (state.pending.fallT >= 0.98 || performance.now() > (state.pendingUntil || 0))) {
      const finished = state.pending;
      state.pending = null;
      enterFocus(finished);
    }

    if (!state.focus && state.hasPointer) {
      state.spot.c.lerp(state.pointerTarget, Math.min(1, dt * 7));
      state.spot.r += (5.0 - state.spot.r) * Math.min(1, dt * 5);
    }
    state.spotMats.forEach(function (m) {
      m.uniforms.uSpotR.value = state.spot.r;
    });

    if (state.camT < 1) {
      state.camT = Math.min(1, state.camT + dt * 1.8);
      const e = 1 - Math.pow(1 - state.camT, 3);
      camera.position.lerpVectors(state.camFrom, state.camTo, e);
      state.lookNow.lerpVectors(state.lookFrom, state.lookTo, e);
    } else {
      camera.position.copy(state.camTo);
      state.lookNow.copy(state.lookTo);
    }
    camera.lookAt(state.lookNow);

    const rect = canvas.getBoundingClientRect();
    state.pieces.forEach(function (p) {
      p.pivot.getWorldPosition(tmp);
      tmp.y = 1.02;
      tmp.project(camera);
      p.sx = (tmp.x * 0.5 + 0.5) * rect.width;
      p.sy = (-tmp.y * 0.5 + 0.5) * rect.height;
      const x = (tmp.x * 0.5 + 0.5) * rect.width;
      const y = (-tmp.y * 0.5 + 0.5) * rect.height;
      p.el.style.transform =
        "translate(-50%, -100%) translate(" + x + "px," + (y - 26) + "px)";
      p.el.style.opacity = p.reveal > 0.55 && !state.focus && !p.fallen ? 1 : 0;
    });

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }


  /* ---------- 深浅色切换：3D 场景跟着换 ---------- */
  function applyPalette(theme) {
    const dark = theme === "dark";
    const bg = dark ? 0x0a0f0d : 0xf4f2ea;
    renderer.setClearColor(bg, 1);
    scene.fog.color.set(bg);
    if (state.board) {
      state.board.material.uniforms.uPaper.value.set(dark ? "#8fa69c" : "#fbf9f2");
      state.board.material.uniforms.uInk.value.set(dark ? "#0a1210" : "#14140f");
    }
    state.pieces.forEach(function (pc) {
      pc.mat.uniforms.uPiece.value.set(dark ? "#efe0bd" : "#f3e7c8");
    });
    if (document.body.classList.contains("chess-page")) {
      document.body.style.background = dark ? "#0a0f0d" : "";
    }
    if (typeof renderer.render === "function" && state.board) {
      renderer.render(scene, camera);
    }
  }

  document.addEventListener("themechange", function (e) {
    applyPalette(e.detail.theme);
  });

  /* ---------- 启动 ---------- */
  function boot() {
    if (!window.THREE) throw new Error("three.js 未加载");
    if (!window.CHESS_GEO) throw new Error("棋盘模型数据未加载");

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("load", resize);
    setTimeout(resize, 120);

    buildScene();
    goHome(false);
    applyPalette(document.documentElement.getAttribute("data-theme") || "light");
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
})();










