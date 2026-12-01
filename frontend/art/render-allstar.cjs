// 올스타전 이벤트 삽화 14장. 선수는 게임의 공용 선수 렌더러(src/lib/character/avatar.ts)로 그리고,
// 무대·소품·분장은 pixelfx Painter로, 꽃가루·불꽃·별·Zzz 같은 효과는 pixelfx 효과를 정지 화면으로 찍어 얹는다.
//   git clone https://github.com/patch-gg/pixelfx /path/to/pixelfx
//   node art/render-allstar.cjs /path/to/pixelfx        (frontend 폴더에서)
// 결과: art/allstar/<장면>.png (160×96 원본 크기), art/allstar/sheet.png (전체 모음 2배)
const fs = require("node:fs"), path = require("node:path"), ts = require("typescript");
const root = path.resolve(__dirname, ".."), cache = new Map();
// render-handshake-design.cjs와 같은 방식: @/ 경로가 있는 TS 모듈을 그대로 불러온다
function load(rel) { const name = path.resolve(root, "src", rel), file = fs.existsSync(name + ".ts") ? name + ".ts" : fs.existsSync(name + "/index.ts") ? name + "/index.ts" : name; if (cache.has(file)) return cache.get(file).exports; const m = { exports: {} }; cache.set(file, m); if (file.endsWith(".json")) return (m.exports = JSON.parse(fs.readFileSync(file, "utf8"))); const js = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText; new Function("require", "module", "exports", js)((n) => load(n.startsWith("@/") ? n.slice(2) : path.relative(path.join(root, "src"), path.resolve(path.dirname(file), n))), m, m.exports); return m.exports; }

(async () => {
  const { pathToFileURL } = require("node:url");
  const fxRoot = path.resolve(process.argv[2] ?? "");
  if (!fs.existsSync(path.join(fxRoot, "src/core/index.js"))) throw Error("pixelfx 폴더 경로를 넘겨 주세요.");
  const core = await import(pathToFileURL(path.join(fxRoot, "src/core/index.js")).href);
  const { encodePNG } = await import(pathToFileURL(path.join(fxRoot, "tools/lib/png.mjs")).href);
  const { drawAvatar, createAvatarBuffers } = load("lib/character/avatar");
  const { TROPHY_POSES, motionFor, poseAt } = load("lib/character/poses");
  const { DEFAULT_LOOK } = load("content/appearance");
  const { hex, mix, scale } = core;
  const W = 160, H = 96, GROUND = 80;
  const out = path.join(root, "art/allstar");
  fs.mkdirSync(out, { recursive: true });

  // 색: 게임 잉크/종이 + 올스타 밤 경기(남색 하늘, 청록 펜스, 금색 장식)
  const C = {
    ink: hex("#1a1310"), paper: hex("#f7f4ee"), night: hex("#141c33"), night2: hex("#26324f"), night3: hex("#3b4a72"),
    teal: hex("#175659"), teal2: hex("#2b7675"), gold0: hex("#9a6a12"), gold: hex("#e2a628"), gold2: hex("#ffe07a"),
    grass: hex("#3f6b3c"), grass2: hex("#4a7a45"), dirt: hex("#a9825a"), dirt2: hex("#c49a6c"), red: hex("#c8323a"),
    pink0: hex("#a8456b"), pink: hex("#e07a9c"), pink2: hex("#f7b3c8"), brown0: hex("#4a2815"), brown: hex("#7a4724"), brown2: hex("#a0683a"),
    white: hex("#ffffff"), grey: hex("#85878f"), grey2: hex("#c2c4cc"), wood: hex("#6d3f20"), wood2: hex("#935a32"),
  };

  // ---- 선수 ----
  const buffers = createAvatarBuffers();
  const STAND = { ...TROPHY_POSES[0], nearElbow: [70, 96], nearHand: [72, 112], farElbow: [42, 96], farHand: [40, 112], batAngle: -60 };
  const pose = (extra) => ({ ...STAND, ...extra });
  const pitcher = (look, more = {}) => ({ playerType: "pitcher", look: { ...DEFAULT_LOOK, ...look }, gear: { delivery: "overhand", glove: 0 }, left: false, ...more });
  const batter = (look, more = {}) => ({ playerType: "batter", look: { ...DEFAULT_LOOK, ...look }, gear: { bat: 0 }, left: false, ...more });
  // 자세 좌표(104×152칸)를 64×64 그림의 픽셀로 바꾼다 (avatar.ts의 OFFSET_X 20, TOP 8, 한 픽셀 2.25칸)
  const toPx = ([x, y], ax, ay, flip) => { const px = Math.round((x + 20) / 2.25); return [ax + (flip ? 63 - px : px), ay + Math.round((y - 8) / 2.25)]; };
  // 선수를 (ax, ay)에 올린다. 발밑은 ay+61이다. recolor로 동상처럼 색을 바꿀 수 있다
  function actor(f, spec, raw, ax, ay = GROUND - 61, recolor) {
    const px = drawAvatar(buffers, spec, raw, { background: false, number: false, ball: false });
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const c = px.data[y * 64 + x], tx = ax + x, ty = ay + y;
      if (c && tx >= 0 && ty >= 0 && tx < W && ty < H) f.color[ty * W + tx] = recolor ? recolor(c) : c;
    }
    const at = (point) => toPx(point, ax, ay, spec.left);
    return { head: at(raw.head), far: at(raw.farHand), near: at(raw.nearHand), hip: at(raw.hip), chest: at(raw.chest) };
  }

  // ---- pixelfx 효과를 t초 시점의 정지 화면으로 찍는다 ----
  const fxCache = new Map();
  async function effect(f, name, x, y, t, opts = {}, layer) {
    if (!fxCache.has(name)) fxCache.set(name, await import(pathToFileURL(path.join(fxRoot, `src/fx/${name}.js`)).href));
    const fx = core.createFx(fxCache.get(name), { x, y, ...opts });
    for (let s = 0; s < t; s += 1 / 30) fx.update(1 / 30);
    if (layer) fx.draw(f, layer); else { fx.draw(f, "back"); fx.draw(f, "front"); }
  }
  // 상태 효과(별·Zzz·하트)는 머리 크기를 알아야 해서 우리 선수 머리에 맞춘 가짜 몸 정보를 넘긴다
  const headActor = (h = 26) => ({ ...core.stockActor(2), y: -h, w: 22, h, head: [0, -h] });

  // ---- 공용 배경과 소품 ----
  function stadium(p, { banner = "ALL-STAR", field = "grass" } = {}) {
    for (let y = 0; y < 36; y++) p.rect(0, y, W, 1, mix(C.night, C.night2, y / 36));
    [[12, 5], [33, 12], [58, 4], [96, 9], [121, 3], [141, 13], [77, 15], [107, 18]].forEach(([x, y]) => p.px(x, y, C.grey2));
    // 조명탑
    for (const x of [8, 151]) {
      p.rect(x, 6, 1, 30, C.night3);
      p.rect(x - 4, 2, 9, 5, C.ink); p.rect(x - 3, 3, 7, 3, C.gold2);
      p.glow(x, 4, 16, C.gold2, 0.35);
    }
    // 관중석: 여러 색 점으로 관중을 찍는다
    p.rect(0, 30, W, 22, hex("#232a42"));
    const crowd = ["#e07a9c", "#f1e0bf", "#3f82c9", "#e2a628", "#5fbfae", "#c8323a", "#c2c4cc"];
    for (let y = 32; y < 51; y += 3) for (let x = (y % 2) * 2; x < W; x += 4) p.rect(x, y, 2, 2, hex(crowd[(x * 7 + y * 3) % crowd.length]));
    // 펜스와 현수막
    p.rect(0, 52, W, 9, C.teal); p.rect(0, 52, W, 1, C.teal2); p.rect(0, 60, W, 1, C.ink);
    if (banner) {
      const [bw] = p.measure(banner, { font: "big" });
      p.rect(80 - bw / 2 - 4, 53, bw + 8, 7, C.night); p.text(banner, 80, 53, C.gold, { font: "big", align: "center" });
      for (const s of [-1, 1]) star(p, 80 + s * (bw / 2 + 9), 56, C.gold2);
    }
    if (field === "grass") for (let y = 61; y < H; y += 4) p.rect(0, y, W, 4, (y / 4) % 2 < 1 ? C.grass : C.grass2);
    if (field === "dirt") { for (let y = 61; y < H; y += 4) p.rect(0, y, W, 4, (y / 4) % 2 < 1 ? C.grass : C.grass2); p.ellipse(80, 88, 78, 14, C.dirt); p.ellipse(80, 89, 70, 10, C.dirt2); }
    if (field === "stage") { for (let y = 61; y < H; y += 4) p.rect(0, y, W, 4, (y / 4) % 2 < 1 ? C.grass : C.grass2); }
  }
  function stage(p, x0 = 24, x1 = 136, top = GROUND, label = "") {
    p.rect(x0, top, x1 - x0, 3, C.wood2); p.rect(x0, top + 3, x1 - x0, 10, C.wood); p.rect(x0, top, x1 - x0, 1, C.ink);
    for (let x = x0 + 6; x < x1; x += 12) p.rect(x, top + 3, 1, 10, C.brown0);
    p.rect(x0, top + 13, x1 - x0, 1, C.ink);
    if (label) { const [lw] = p.measure(label); p.rect((x0 + x1) / 2 - lw / 2 - 2, top + 5, lw + 4, 7, C.night); p.text(label, (x0 + x1) / 2, top + 6, C.gold, { align: "center" }); }
  }
  // 위에서 내려오는 반투명 조명 원뿔
  function cone(f, x, color, a = 0.18) {
    for (let y = 0; y < GROUND + 3; y++) {
      const half = y < GROUND ? 3 + y * 0.3 : 26 - (y - GROUND) * 4;
      for (let px = Math.max(0, Math.round(x - half)); px < Math.min(W, Math.round(x + half)); px++) f.color[y * W + px] = mix(f.color[y * W + px], color, a);
    }
  }
  function star(p, x, y, c) { p.px(x, y - 2, c); p.rect(x - 1, y - 1, 3, 3, c); p.px(x - 2, y, c); p.px(x + 2, y, c); p.px(x, y + 2, c); }
  function board(p, x, y, w, h, lines, color = C.gold2) {
    p.rect(x - 1, y - 1, w + 2, h + 2, C.ink); p.rect(x, y, w, h, hex("#0c1020")); p.rect(x, y, w, 1, C.night3);
    lines.forEach(([text, font, c], i) => p.text(text, x + w / 2, y + 2 + i * (font === "big" ? 9 : 7), c ?? color, { font, align: "center" }));
  }
  function bubble(p, x, y, text, c = C.ink) {
    const [w] = p.measure(text); p.rect(x - w / 2 - 3, y - 1, w + 6, 9, C.ink); p.rect(x - w / 2 - 2, y, w + 4, 7, C.paper);
    p.rect(x - 1, y + 8, 3, 1, C.ink); p.px(x, y + 9, C.ink); p.text(text, x, y + 1, c, { align: "center" });
  }
  function ball(p, x, y) { p.circle(x, y, 2, C.ink); p.circle(x, y, 1.5, C.paper); p.px(x - 1, y, C.red); }
  function heart(p, x, y, c = C.pink) { p.sprite([".#.#.", "#####", "#####", ".###.", "..#.."], { "#": c }, x - 2, y - 2); }
  function note(p, x, y, c = C.gold2) { p.rect(x + 2, y, 1, 5, c); p.rect(x + 2, y, 3, 1, c); p.rect(x, y + 4, 3, 2, c); }

  // ---- 장면 ----
  const scenes = [];
  const scene = (id, draw) => scenes.push({ id, draw });

  // 1. 올스타전 MVP: 단상 위에서 트로피를 흔들어 올린다. 불꽃과 꽃가루
  scene("mvp", async (f, p) => {
    stadium(p, { banner: "" });
    await effect(f, "explosions/firework-burst", 24, 40, 1.2, { palette: ["#123a3a", "#1f6560", "#2e8f86", "#58c0b0", "#a8ecd8", "#e0fff6", "#ffffff"], light: 0.6 });
    await effect(f, "explosions/firework-burst", 138, 36, 1.5, { palette: ["#3a2510", "#7a521f", "#b07a3a", "#d2a261", "#f4cd54", "#fff1a6", "#ffffff"], light: 0.6 });
    p.rect(0, 52, W, 9, C.teal); p.rect(0, 60, W, 1, C.ink);
    board(p, 56, 2, 48, 11, [["MVP", "big"]]);
    cone(f, 80, C.gold2, 0.16);
    // 시상대
    p.rect(60, 70, 40, 13, C.ink); p.rect(61, 71, 38, 11, C.paper); p.rect(61, 71, 38, 2, C.gold); p.text("1", 80, 75, C.gold0, { align: "center" });
    actor(f, pitcher({ hair: 3, hairColor: 1, uniform: 3 }, { holding: "trophy", bareHead: true }), TROPHY_POSES[1], 50, 70 - 61);
    await effect(f, "ui/confetti", 80, 94, 2.2);
  });

  // 2. 홈런레이스 홈런왕: 금 왕관, 전광판 HR 24, 하늘로 사라지는 공
  scene("hr-king", async (f, p) => {
    stadium(p, { banner: "", field: "dirt" });
    await effect(f, "explosions/firework-burst", 120, 26, 1.7, { palette: ["#3a2510", "#7a521f", "#b07a3a", "#d2a261", "#f4cd54", "#fff1a6", "#ffffff"], light: 0.7 });
    board(p, 110, 58, 44, 20, [["HR DERBY", "mini", C.paper], ["24", "big"]]);
    // 타구 궤적
    for (let i = 0; i < 18; i++) { const t = i / 17, x = 58 + t * 60, y = 40 - Math.sin(t * Math.PI * 0.9) * 30; p.px(x, y, i % 2 ? C.gold2 : C.paper); }
    ball(p, 120, 20); p.glow(120, 20, 8, C.gold2, 0.4);
    const swing = motionFor("batter", { bat: 0 });
    const a = actor(f, batter({ hair: 5, uniform: 1, skin: 2 }), poseAt(swing, 13 / 15), 20);
    // 헬멧 위 금 왕관
    const [hx, hy] = a.head, top = hy - 17;
    p.poly([[hx - 7, top + 5], [hx - 7, top], [hx - 4, top + 3], [hx, top - 2], [hx + 4, top + 3], [hx + 7, top], [hx + 7, top + 5]], C.ink);
    p.poly([[hx - 6, top + 4], [hx - 6, top + 1], [hx - 4, top + 3.5], [hx, top - 0.5], [hx + 4, top + 3.5], [hx + 6, top + 1], [hx + 6, top + 4]], C.gold);
    p.rect(hx - 6, top + 3, 12, 1, C.gold2); p.px(hx, top + 2, C.red);
    // 바구니 가득한 공
    p.rect(84, 74, 18, 9, C.ink); p.rect(85, 75, 16, 7, C.wood2);
    for (const [x, y] of [[88, 73], [93, 72], [98, 73], [90, 70], [96, 70]]) ball(p, x, y);
    await effect(f, "ui/confetti", 60, 96, 2.4, { seed: 4 });
  });

  // 3. 홈런레이스 꼴찌: 헛스윙에 빙글, 전광판 HR 0, 머리 위 비구름
  scene("hr-last", async (f, p) => {
    stadium(p, { banner: "", field: "dirt" });
    board(p, 110, 58, 44, 20, [["HR DERBY", "mini", C.paper], ["0", "big", C.red]]);
    const swing = motionFor("batter", { bat: 0 });
    const raw = { ...poseAt(swing, 12 / 15), backKnee: [40, 128], backFoot: [24, 140], backTilt: 40, leadKnee: [84, 128], leadFoot: [96, 146] };
    const a = actor(f, batter({ hair: 2, hairColor: 4, uniform: 2 }), raw, 26);
    const [hx, hy] = a.head;
    await effect(f, "status/stunned", hx - 2, hy + 10, 0.9, { actor: headActor(24) });
    // 작은 비구름
    p.ellipse(hx, hy - 24, 10, 4, C.grey); p.ellipse(hx - 5, hy - 26, 5, 4, C.grey); p.ellipse(hx + 4, hy - 27, 6, 4, C.grey2);
    for (const [dx, dy] of [[-6, -18], [-1, -16], [4, -19], [8, -15]]) p.rect(hx + dx, hy + dy, 1, 2, hex("#8bbcec"));
    // 앞에 굴러다니는 공과 OUT 표시
    for (const [x, y] of [[96, 84], [102, 86], [90, 88], [106, 82]]) ball(p, x, y);
    bubble(p, 98, 66, "OUT x10", C.red);
  });

  // 4. 원숭이 분장: 털모자 귀, 꼬리, 바나나. 쪼그려 앉아 머리 긁기
  scene("monkey", async (f, p) => {
    stadium(p, { banner: "" });
    stage(p, 24, 136, GROUND, "FAN SHOW");
    cone(f, 80, C.gold2);
    const raw = pose({ hip: [55, 108], chest: [56, 82], head: [58, 57], leadKnee: [78, 120], leadFoot: [80, 146], backKnee: [34, 120], backFoot: [32, 146], farElbow: [28, 60], farHand: [38, 42], nearElbow: [82, 92], nearHand: [92, 82] });
    // 꼬리는 몸 뒤에 먼저 그린다
    const tail = [[66, 70], [58, 72], [52, 68], [52, 62], [56, 58], [60, 60]];
    for (let i = 1; i < tail.length; i++) p.beam(...tail[i - 1], ...tail[i], 3, C.ink);
    for (let i = 1; i < tail.length; i++) p.beam(...tail[i - 1], ...tail[i], 1.5, C.brown2);
    const a = actor(f, pitcher({ hair: 1, uniform: 0, skin: 1 }, { bareHead: true }), raw, 52);
    const [hx, hy] = a.head;
    // 원숭이 털모자: 모자 위를 덮고 양옆에 큰 귀
    p.ellipse(hx + 2, hy - 2, 13, 12, C.ink); p.ellipse(hx + 2, hy - 2, 12, 11, C.brown); p.ellipse(hx - 1, hy - 8, 6, 3, C.brown2);
    // 귀는 털모자 바깥으로 크게 튀어나오게 모자 뒤가 아니라 위에 그린다
    for (const ex of [hx - 13, hx + 17]) { p.circle(ex, hy, 5, C.ink); p.circle(ex, hy, 4, C.brown); p.circle(ex, hy, 2, C.pink2); }
    const tan = hex("#f0cfa0");
    p.ellipse(hx + 3, hy + 2, 9, 7, C.ink); p.ellipse(hx + 3, hy + 2, 8, 6, tan); p.ellipse(hx - 1, hy - 3, 3, 2, tan); p.ellipse(hx + 7, hy - 3, 3, 2, tan);
    for (const ex of [hx - 1, hx + 6]) { p.rect(ex, hy - 2, 2, 3, C.ink); p.px(ex, hy - 2, C.white); }
    p.px(hx + 2, hy + 3, C.brown0); p.px(hx + 4, hy + 3, C.brown0);
    p.rect(hx, hy + 5, 7, 1, C.ink); p.px(hx - 1, hy + 4, C.ink); p.px(hx + 7, hy + 4, C.ink);
    // 바나나(글러브 손)
    const [bx, by] = a.near;
    p.poly([[bx - 2, by - 16], [bx + 2, by - 17], [bx + 8, by - 10], [bx + 10, by - 2], [bx + 7, by - 1], [bx + 3, by - 8]], C.ink);
    p.poly([[bx - 1, by - 15], [bx + 2, by - 15], [bx + 7, by - 10], [bx + 9, by - 3], [bx + 7, by - 2], [bx + 3, by - 9]], C.gold2);
    p.line(bx + 3, by - 13, bx + 7, by - 5, C.gold); p.px(bx - 1, by - 16, C.brown0);
    bubble(p, 128, 22, "OOK OOK!");
    for (const [x, y] of [[30, 40], [40, 34], [124, 58]]) heart(p, x, y);
  });

  // 5. 공주 분장: 왕관(티아라), 분홍 드레스, 별 지팡이, 꽃잎
  scene("princess", async (f, p) => {
    stadium(p, { banner: "" });
    stage(p, 24, 136, GROUND, "FAN SHOW");
    cone(f, 80, C.pink2, 0.2);
    const raw = pose({ leadKnee: [62, 124], leadFoot: [64, 146], backKnee: [50, 124], backFoot: [48, 146], farElbow: [30, 72], farHand: [22, 54], nearElbow: [76, 92], nearHand: [66, 102] });
    const a = actor(f, pitcher({ hair: 9, hairColor: 3, uniform: 7, skin: 0 }, { bareHead: true }), raw, 48);
    const [hx, hy] = a.head, [cx, cy] = a.hip;
    // 드레스: 허리에서 땅까지 퍼지는 치마, 프릴 두 줄
    p.poly([[cx - 6, cy - 2], [cx + 6, cy - 2], [cx + 15, GROUND], [cx - 15, GROUND]], C.ink);
    p.poly([[cx - 5, cy - 1], [cx + 5, cy - 1], [cx + 14, GROUND - 1], [cx - 14, GROUND - 1]], C.pink);
    p.poly([[cx - 5, cy - 1], [cx - 1, cy - 1], [cx - 6, GROUND - 1], [cx - 14, GROUND - 1]], C.pink2);
    for (let x = cx - 13; x <= cx + 13; x += 3) p.px(x, GROUND - 2, C.paper);
    p.rect(cx - 10, cy + 8, 20, 1, C.pink0); p.rect(cx - 6, cy - 2, 12, 2, C.paper);
    // 티아라
    const top = hy - 13;
    p.rect(hx - 6, top + 3, 13, 2, C.ink); p.rect(hx - 5, top + 3, 11, 1, C.gold);
    for (const dx of [-4, 0, 4]) { p.rect(hx + dx - 1, top + (dx ? 1 : -1), 3, dx ? 2 : 4, C.ink); p.px(hx + dx, top + (dx ? 2 : 0), C.gold2); }
    p.px(hx, top + 1, C.pink);
    // 별 지팡이
    const [wx, wy] = a.far;
    p.line(wx, wy, wx - 3, wy - 12, C.ink); p.line(wx + 1, wy, wx - 2, wy - 12, C.paper);
    star(p, wx - 3, wy - 14, C.gold2); p.glow(wx - 3, wy - 14, 10, C.gold2, 0.5);
    core.sparkle(p, wx + 6, wy - 20, 3, C.white, C.pink2, 0.7);
    await effect(f, "weather/cherry-blossoms", 80, 96, 4.5, { seed: 7 });
  });

  // 6. 최악의 퍼포먼스: 불꽃 마술 대실패. 연기 속에 그을린 채 주저앉음. 그래도 영상은 떡상
  scene("worst", async (f, p) => {
    stadium(p, { banner: "" });
    stage(p, 24, 136, GROUND, "FAN SHOW");
    // 넘어진 마술 상자
    p.rect(98, 70, 16, 10, C.ink); p.rect(99, 71, 14, 8, C.night3); star(p, 106, 75, C.gold);
    await effect(f, "explosions/smoke-bomb", 128, 82, 4.3, { seed: 5 });
    const raw = pose({ hip: [52, 126], chest: [54, 104], head: [58, 80], leadKnee: [80, 124], leadFoot: [92, 146], backKnee: [72, 130], backFoot: [84, 146], farElbow: [36, 118], farHand: [30, 134], nearElbow: [76, 116], nearHand: [84, 132] });
    const soot = (c) => (c === C.ink ? c : mix(c, hex("#2a262f"), 0.35));
    const a = actor(f, pitcher({ hair: 4, hairColor: 0, uniform: 0, skin: 2 }, { bareHead: true }), raw, 42, undefined, soot);
    const [hx, hy] = a.head;
    // 곤두선 머리카락과 연기 한 줄
    for (const dx of [-6, -3, 0, 3, 6]) p.line(hx + dx, hy - 12, hx + dx + (dx > 0 ? 1 : -1), hy - 16, C.ink);
    for (let i = 0; i < 5; i++) p.px(hx + 2 + Math.round(Math.sin(i) * 2), hy - 18 - i * 2, C.grey2);
    p.rect(hx + 2, hy - 1, 2, 1, C.white); p.rect(hx + 7, hy - 1, 2, 1, C.white);
    // 그을린 무대 자국과 실패 도장
    p.ellipse(hx + 2, GROUND + 1, 20, 2, hex("#3a2f2a"));
    p.text("FAIL", 80, 6, C.red, { font: "big", align: "center", outline: C.ink, scale: 2 });
    bubble(p, 120, 40, "...", C.ink);
    board(p, 6, 64, 30, 14, [["BOO", "mini", C.red], ["VIEWS+", "mini", C.gold2]]);
  });

  // 7. 응원단장 흉내: 응원 단상에서 메가폰. 관중이 따라 한다
  scene("cheer", async (f, p) => {
    stadium(p, { banner: "" });
    // 관중이 팔을 들어 올린다
    for (let x = 4; x < W; x += 8) { p.rect(x, 40, 1, 3, C.paper); p.rect(x + 3, 41, 1, 3, C.paper); }
    p.text("GO! GO!", 126, 22, C.gold2, { font: "big", align: "center", outline: C.ink });
    // 줄무늬 응원 단상
    p.rect(56, 72, 48, 10, C.ink); for (let x = 57; x < 103; x += 6) p.rect(x, 73, 3, 8, C.red), p.rect(x + 3, 73, 3, 8, C.paper);
    const raw = pose({ farElbow: [74, 70], farHand: [86, 64], farInFront: 1, nearElbow: [80, 64], nearHand: [86, 42] });
    const a = actor(f, pitcher({ hair: 6, hairColor: 2, uniform: 4, skin: 3 }, { bareHead: true }), raw, 46, 72 - 61);
    // 메가폰
    const [mx, my] = a.far;
    p.poly([[mx - 1, my - 2], [mx + 10, my - 6], [mx + 10, my + 4], [mx - 1, my + 2]], C.ink);
    p.poly([[mx, my - 1], [mx + 9, my - 5], [mx + 9, my + 3], [mx, my + 1]], C.red); p.rect(mx + 8, my - 5, 1, 9, C.paper);
    for (const [dx, dy] of [[13, -6], [15, -1], [13, 4]]) p.line(mx + dx, my + dy, mx + dx + 3, my + dy + Math.sign(dy) * 2, C.gold2);
    for (const x of [20, 140]) { p.rect(x, 64, 1, 16, C.ink); p.poly([[x + 1, 64], [x + 12, 67], [x + 1, 70]], x < 80 ? C.gold : C.teal2); }
  });

  // 8. 슬라이딩 세리머니 실패: 젖은 방수포에서 베이스를 지나쳐 미끄러진다
  scene("slide-fail", async (f, p) => {
    stadium(p, { banner: "" });
    p.rect(0, 74, W, 22, hex("#3f82c9")); p.rect(0, 74, W, 1, hex("#8bbcec"));
    for (let x = 6; x < W; x += 14) p.rect(x, 80 + (x % 3), 6, 1, hex("#8bbcec"));
    // 베이스는 뒤에 남는다
    p.poly([[22, 80], [32, 78], [36, 81], [26, 83]], C.ink); p.poly([[23, 80], [32, 79], [35, 81], [26, 82]], C.paper);
    for (let i = 0; i < 4; i++) p.rect(40 + i * 10, 78 + (i % 2), 6, 1, C.white);
    const raw = pose({ head: [96, 118], chest: [74, 126], hip: [52, 128], leadKnee: [30, 132], leadFoot: [12, 138], leadTilt: 80, backKnee: [34, 136], backFoot: [16, 146], backTilt: 70, farElbow: [96, 128], farHand: [112, 126], nearElbow: [100, 134], nearHand: [116, 140] });
    const a = actor(f, pitcher({ hair: 0, uniform: 5, skin: 1 }), raw, 52, 80 - 61);
    await effect(f, "water/splash", a.far[0] + 10, 84, 0.35, { seed: 2 });
    bubble(p, 40, 46, "OOPS!", C.red);
    p.text("SAFE?", 130, 40, C.gold2, { font: "big", align: "center", outline: C.ink });
  });

  // 9. 마스코트와 댄스 배틀: 야구공 머리 마스코트(오리지널) vs 선수, 디스코 조명
  scene("mascot-dance", async (f, p) => {
    stadium(p, { banner: "" });
    stage(p, 8, 152);
    cone(f, 44, hex("#3f82c9"), 0.18); cone(f, 116, C.pink, 0.18);
    p.text("VS", 80, 40, C.gold2, { font: "big", align: "center", outline: C.ink });
    const raw = pose({ farElbow: [30, 66], farHand: [22, 44], nearElbow: [76, 98], nearHand: [66, 104], leadKnee: [74, 122], leadFoot: [78, 146], backKnee: [44, 128], backFoot: [40, 146] });
    actor(f, pitcher({ hair: 7, hairColor: 9, uniform: 0, skin: 4 }, { bareHead: true }), raw, 10);
    // 마스코트: 커다란 야구공 머리, 청록 몸통, 양팔 위로
    const mx = 116;
    p.rect(mx - 9, 58, 18, 18, C.ink); p.rect(mx - 8, 59, 16, 16, C.teal); p.rect(mx - 8, 59, 4, 16, C.teal2);
    for (const s of [-1, 1]) { p.line(mx + s * 8, 62, mx + s * 16, 46, C.ink); p.line(mx + s * 8, 63, mx + s * 15, 47, C.teal2); p.circle(mx + s * 16, 45, 3, C.paper); }
    for (const s of [-1, 1]) { p.rect(mx + s * 5 - 3, 75, 6, 5, C.ink); p.rect(mx + s * 5 - 2, 76, 4, 3, C.teal); p.rect(mx + s * 5 - 4, 79, 8, 2, C.paper); }
    p.circle(mx, 46, 14, C.ink); p.circle(mx, 46, 13, C.paper); p.circle(mx - 3, 42, 6, C.white);
    for (let i = 0; i < 6; i++) { p.px(mx - 10 + i, 36 + i * 3, C.red); p.px(mx + 10 - i, 36 + i * 3, C.red); }
    p.rect(mx - 6, 43, 3, 4, C.ink); p.rect(mx + 3, 43, 3, 4, C.ink); p.px(mx - 5, 43, C.white); p.px(mx + 4, 43, C.white);
    p.rect(mx - 3, 51, 7, 2, C.ink); p.rect(mx - 2, 52, 5, 1, C.red);
    p.ellipse(mx, 33, 12, 3, C.ink); p.ellipse(mx, 33, 11, 2, C.gold);
    for (const [x, y, c] of [[30, 14, C.pink], [80, 22, C.gold2], [136, 12, hex("#5fbfae")], [60, 8, hex("#8bbcec")]]) core.sparkle(p, x, y, 3, c, C.white, 0.8);
    for (const [x, y] of [[66, 56], [92, 50], [100, 62]]) note(p, x, y);
  });

  // 10. 동상 챌린지: 금색 동상처럼 굳었는데 비둘기가 앉았다
  scene("statue", async (f, p) => {
    stadium(p, { banner: "" });
    // 받침대와 명판
    p.rect(54, 72, 52, 12, C.ink); p.rect(55, 73, 50, 10, C.grey); p.rect(55, 73, 50, 2, C.grey2);
    p.rect(68, 76, 24, 5, C.gold0); p.text("LEGEND", 80, 76, C.gold2, { align: "center" });
    const golden = (c) => { if (c === C.ink) return hex("#5a3d0a"); const l = core.luma(c); return l > 0.75 ? C.gold2 : l > 0.5 ? C.gold : l > 0.3 ? hex("#c08a1c") : C.gold0; };
    const raw = pose({ farElbow: [34, 62], farHand: [26, 40], nearElbow: [74, 94], nearHand: [70, 106], leadKnee: [70, 122], leadFoot: [74, 146], backKnee: [44, 126], backFoot: [40, 146] });
    const a = actor(f, pitcher({ hair: 0, uniform: 0 }), raw, 46, 72 - 61, golden);
    const [hx, hy] = a.head;
    // 비둘기(오리지널 작은 새)
    p.sprite(["..##....", ".#ow#...", ".####...", "..#####.", "..######", "...####.", "....p.p."], { "#": "#85878f", o: "#ffffff", w: "#1a1310", p: "#e07a9c" }, hx - 2, hy - 24);
    p.px(hx - 3, hy - 21, hex("#e2a628"));
    for (const [x, y] of [[24, 40], [136, 44], [30, 60], [126, 34]]) { p.rect(x - 1, y - 1, 3, 4, C.ink); p.px(x, y, C.white); p.glow(x, y, 6, C.white, 0.5); }
    bubble(p, hx + 26, hy - 26, "COO?");
  });

  // 11. 배트 플립 실패: 던진 배트가 떨어져 머리를 쿵
  scene("bat-flip-bonk", async (f, p) => {
    stadium(p, { banner: "", field: "dirt" });
    const raw = pose({ farElbow: [36, 66], farHand: [30, 46], nearElbow: [80, 66], nearHand: [86, 46], leadKnee: [68, 124], leadFoot: [72, 146], backKnee: [46, 124], backFoot: [42, 146] });
    const a = actor(f, pitcher({ hair: 1, uniform: 6, skin: 2 }, { gear: { delivery: "overhand", glove: 5 } }), raw, 48);
    const [hx, hy] = a.head;
    // 회전하는 배트와 잔상
    for (const [k, alpha] of [[2, 0.25], [1, 0.5]]) p.beam(hx - 10 - k * 6, hy - 30 + k * 2, hx + 6 - k * 6, hy - 22 + k * 3, 2, C.wood2, alpha);
    p.beam(hx - 8, hy - 26, hx + 8, hy - 15, 4, C.ink); p.beam(hx - 7, hy - 26, hx + 7, hy - 16, 2.5, hex("#e0b078"));
    // 쿵 효과
    await effect(f, "status/stunned", hx - 2, hy + 12, 1.2, { actor: headActor(26) });
    p.text("BONK!", hx + 30, hy - 28, C.gold2, { font: "big", align: "center", outline: C.ink });
    for (const [dx, dy] of [[-14, -16], [14, -14], [-12, -6]]) p.line(hx + dx, hy + dy, hx + dx * 1.4, hy + dy * 1.3, C.paper);
  });

  // 12. 등장곡 열창: 핸드 마이크로 노래하고 관중석은 휴대폰 불빛
  scene("karaoke", async (f, p) => {
    stadium(p, { banner: "" });
    for (let i = 0; i < 26; i++) { const x = (i * 37) % W, y = 32 + ((i * 13) % 18); p.rect(x, y, 1, 2, C.white); p.glow(x, y, 3, C.gold2, 0.5); }
    stage(p);
    cone(f, 80, hex("#c4b3ea"), 0.22);
    const raw = pose({ farElbow: [74, 92], farHand: [80, 76], farInFront: 1, nearElbow: [36, 70], nearHand: [24, 56], head: [60, 54] });
    const a = actor(f, pitcher({ hair: 10, hairColor: 11, uniform: 8, skin: 1 }, { bareHead: true }), raw, 48);
    const [mx, my] = a.far;
    p.rect(mx - 1, my - 2, 4, 10, C.ink); p.rect(mx, my - 1, 2, 8, C.gold); p.circle(mx + 1, my - 5, 3.5, C.ink); p.circle(mx + 1, my - 5, 2.6, C.grey2); p.px(mx, my - 6, C.white);
    for (const [x, y, c] of [[100, 30, C.gold2], [110, 20, C.pink2], [92, 18, hex("#a8e6d6")], [46, 28, C.gold2]]) note(p, x, y, c);
    p.text("LA LA LA", 124, 56, C.gold2, { align: "center" });
  });

  // 13. 스피드건 12km/h: 너무 느린 공, 공을 앞지르는 달팽이
  scene("speedgun", async (f, p) => {
    stadium(p, { banner: "" });
    p.ellipse(42, 84, 30, 6, C.dirt); p.ellipse(42, 83, 22, 4, C.dirt2);
    const throwPose = poseAt(motionFor("pitcher", { delivery: "overhand", glove: 0 }), 22 / 15);
    actor(f, pitcher({ hair: 2, hairColor: 6, uniform: 9, skin: 0 }), throwPose, 10);
    board(p, 104, 4, 50, 20, [["SPEED", "mini", C.paper], ["12KM/H", "big", C.red]]);
    // 둥실 떠가는 공과 느린 잔상
    for (let i = 0; i < 6; i++) p.circle(80 + i * 3, 38 + Math.sin(i) * 1, 1, C.grey2, 0.2 + i * 0.1);
    ball(p, 100, 38);
    for (const [dx, dy] of [[-5, -3], [-6, 0], [-5, 3]]) p.line(100 + dx, 38 + dy, 100 + dx - 3, 38 + dy, C.paper, 0.6);
    // 달팽이
    const sx = 126, sy = 78;
    p.rect(sx - 6, sy + 1, 14, 2, C.ink); p.rect(sx - 5, sy + 1, 12, 1, hex("#b4c7a4"));
    p.circle(sx, sy - 3, 5, C.ink); p.circle(sx, sy - 3, 4, C.brown2); p.circle(sx, sy - 3, 2, C.gold); p.px(sx, sy - 3, C.brown0);
    p.line(sx + 6, sy, sx + 8, sy - 5, C.ink); p.line(sx + 7, sy, sx + 10, sy - 4, C.ink);
    for (const [dx, dy] of [[-10, -2], [-12, 0], [-10, 2]]) p.line(sx + dx, sy + dy, sx + dx - 4, sy + dy, C.paper);
    bubble(p, 126, 58, "WIN!");
  });

  // 14. 벤치 낮잠: 올스타 더그아웃 벤치에서 잠들어 생중계 화면에 잡힌다
  scene("bench-nap", async (f, p) => {
    stadium(p, { banner: "" });
    // 더그아웃 지붕과 벽
    p.rect(0, 0, W, 10, C.ink); p.rect(0, 0, W, 9, C.teal); p.rect(0, 8, W, 1, C.teal2);
    p.rect(0, 30, W, 50, hex("#2d3550")); p.rect(0, 30, W, 1, C.ink);
    for (let x = 10; x < W; x += 30) p.rect(x, 34, 18, 10, hex("#3b4a72"));
    p.rect(0, 80, W, 16, hex("#5a5248"));
    // 벤치
    p.rect(14, 66, 132, 4, C.ink); p.rect(15, 66, 130, 3, C.wood2); for (const x of [20, 78, 138]) p.rect(x, 70, 3, 10, C.ink);
    const raw = pose({ hip: [44, 106], chest: [48, 84], head: [56, 62], leadKnee: [76, 108], leadFoot: [78, 140], backKnee: [70, 110], backFoot: [72, 142], farElbow: [36, 100], farHand: [44, 110], nearElbow: [72, 98], nearHand: [66, 108] });
    const a = actor(f, pitcher({ hair: 0, uniform: 3, skin: 3 }), raw, 46, 66 - 50);
    const [hx, hy] = a.head;
    // 감은 눈: 눈 자리를 피부색 선 위 짧은 잉크 선으로 덮는다
    p.rect(hx - 1, hy - 1, 4, 3, hex("#b98454")); p.rect(hx + 6, hy - 1, 3, 3, hex("#b98454"));
    p.rect(hx - 1, hy, 4, 1, C.ink); p.rect(hx + 6, hy, 3, 1, C.ink);
    p.px(hx + 8, hy + 5, hex("#8bbcec"));
    await effect(f, "status/sleep", hx - 4, hy + 12, 1.6, { actor: headActor(26) }, "front");
    // 생중계 표시
    p.rect(4, 12, 26, 9, C.ink); p.rect(5, 13, 24, 7, C.red); p.circle(9, 16, 1.5, C.white); p.text("LIVE", 19, 14, C.white, { align: "center" });
    p.text("ZZZ...", 124, 22, C.grey2, { font: "big", align: "center" });
  });

  // ---- 그려서 내보낸다 ----
  const rgbaOf = (f) => core.composite(f, new Uint8ClampedArray(W * H * 4), null);
  const cols = 4, gap = 4, k = 2, rows = Math.ceil(scenes.length / cols);
  const sheetW = (cols * (W + gap) + gap) * k, sheetH = (rows * (H + gap) + gap) * k, sheet = new Uint8ClampedArray(sheetW * sheetH * 4).fill(255);
  for (let i = 0; i < sheet.length; i += 4) sheet.set([0xef, 0xec, 0xe6, 255], i);
  for (const [index, { id, draw }] of scenes.entries()) {
    const f = core.createFrame(W, H);
    await draw(f, new core.Painter(f));
    const rgba = rgbaOf(f);
    // 투명한 칸이 남지 않게 배경을 깔았지만, 만약을 위해 잉크색으로 채운다
    for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 255) { const a = rgba[i] / 255; for (let c = 1; c <= 3; c++) rgba[i - c] = rgba[i - c] * a + 0x14 * (1 - a); rgba[i] = 255; }
    fs.writeFileSync(path.join(out, `${id}.png`), encodePNG(W, H, rgba));
    const ox = gap + (index % cols) * (W + gap), oy = gap + Math.floor(index / cols) * (H + gap);
    for (let y = 0; y < H * k; y++) for (let x = 0; x < W * k; x++) {
      const s = (Math.floor(y / k) * W + Math.floor(x / k)) * 4, d = ((oy * k + y) * sheetW + ox * k + x) * 4;
      sheet.set(rgba.subarray(s, s + 4), d);
    }
  }
  fs.writeFileSync(path.join(out, "sheet.png"), encodePNG(sheetW, sheetH, sheet));
  console.log(`올스타 장면 ${scenes.length}장: ${scenes.map((s) => s.id).join(", ")}`);
})().catch((error) => { console.error(error); process.exit(1); });
