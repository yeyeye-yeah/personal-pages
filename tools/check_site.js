// 部署后完整性检查：本地引用、图片元数据、页面互链
const fs = require("fs");
const path = require("path");

const root = process.argv[2] || path.join(__dirname, "..");
let errors = 0;
const fail = (m) => { errors++; console.log("  ✗ " + m); };
const ok = (m) => console.log("  ✓ " + m);

const pages = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".html")) pages.push(p);
  }
})(root);

console.log("== 页面 ==");
console.log("  " + pages.map((p) => path.relative(root, p)).join("\n  "));

console.log("== 本地引用 ==");
let refs = 0;
for (const p of pages) {
  const html = fs.readFileSync(p, "utf8");
  const dir = path.dirname(p);
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    let u = m[1];
    if (/^(https?:|mailto:|tel:|#|data:)/.test(u)) continue;
    u = u.split("#")[0].split("?")[0];
    if (!u) continue;
    refs++;
    if (!fs.existsSync(path.join(dir, u))) fail(`${path.relative(root, p)} → ${m[1]}`);
  }
}
ok(`${refs} 个本地引用全部存在`);

console.log("== 图片元数据 ==");
function checkMeta(file, key) {
  const code = fs.readFileSync(path.join(root, "assets/js", file), "utf8");
  const sandbox = {};
  new Function("window", code)(sandbox);
  const data = sandbox[key];
  const photos = data.photos || [];
  let bad = 0;
  for (const p of photos) {
    for (const sub of ["thumb", "full"]) {
      if (!fs.existsSync(path.join(root, "assets/photos", sub, p.file))) {
        bad++;
        fail(`缺失图片 ${sub}/${p.file}`);
      }
    }
  }
  ok(`${file}: ${photos.length} 条元数据，缺失 ${bad}`);
}
checkMeta("photos.js", "PHOTOS");
checkMeta("colors.js", "COLORS");

console.log("== 图表 ==");
const charts = fs.readdirSync(path.join(root, "assets/img/charts"));
ok(`${charts.length} 张图表：${charts.join(", ")}`);

console.log("");
console.log(errors ? `结果：${errors} 个错误` : "结果：全部通过");
process.exit(errors ? 1 : 0);
