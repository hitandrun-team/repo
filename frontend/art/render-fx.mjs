// pixelfx 효과를 public/fx에 스프라이트 시트 PNG로 뽑는다. 크기와 장 수는 src/lib/character/effects.ts를 따른다.
//   node art/render-fx.mjs ../../pixelfx                 전부
//   node art/render-fx.mjs ../../pixelfx logo-homerun    하나만
// source가 local:이름이면 pixelfx 대신 art/fx/이름.mjs의 우리 효과를 쓴다 (pixelfx 핵심 함수를 넘겨받는다)

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { EFFECT_SHEETS } from "../src/lib/character/effects.ts";

const [pixelfxRoot, only] = process.argv.slice(2);
if (!pixelfxRoot) throw new Error("pixelfx 폴더 경로를 넘겨 주세요.");

const load = (path) => import(pathToFileURL(resolve(pixelfxRoot, path)).href);
const core = await load("src/core/index.js");
const { encodePNG } = await load("tools/lib/png.mjs");

// 히트앤런 색에 맞춘다: 청록, 브론즈, 크림 (FE.md의 Dugout Teal)
const OPTIONS = {
  "hit-spark": { palette: ["#3a2510", "#7a521f", "#b07a3a", "#d2a261", "#f4cd54", "#fff1a6", "#ffffff"], height: 0, light: 0.5 },
  fireworks: {
    palette: ["#123a3a", "#1f6560", "#2e8f86", "#58c0b0", "#a8ecd8", "#e0fff6", "#ffffff"],
    core: ["#3a2510", "#7a521f", "#b07a3a", "#d2a261", "#f4cd54", "#fff1a6", "#ffffff"],
    light: 0.6,
  },
};

const output = resolve(import.meta.dirname, "../public/fx");
mkdirSync(output, { recursive: true });

for (const sheet of EFFECT_SHEETS) {
  if (only && sheet.id !== only) continue;
  const effect = sheet.source.startsWith("local:")
    ? (await import(pathToFileURL(resolve(import.meta.dirname, `fx/${sheet.source.slice(6)}.mjs`)).href)).makeEffect(core)
    : await load(`src/fx/${sheet.source}.js`);
  const [originX, originY] = effect.meta.origin;
  const { frameWidth: w, frameHeight: h, frames, columns, fps } = sheet;
  const fx = core.createFx(effect, { x: originX, y: originY, ...OPTIONS[sheet.id] });
  const rows = Math.ceil(frames / columns);
  const sheetWidth = w * columns;
  const out = new Uint8ClampedArray(sheetWidth * h * rows * 4);
  const frame = core.createFrame(w, h);
  const rgba = new Uint8ClampedArray(w * h * 4);

  for (let index = 0; index < frames; index++) {
    core.clearFrame(frame);
    fx.draw(frame, "back");
    fx.draw(frame, "front");
    core.composite(frame, rgba, null);
    const left = (index % columns) * w;
    const top = Math.floor(index / columns) * h;
    for (let y = 0; y < h; y++) out.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), ((top + y) * sheetWidth + left) * 4);
    fx.update(1 / fps);
  }
  // sharp가 있으면 색 수를 줄여 파일을 작게 만든다 (프로젝트에 이미 있는 Next.js의 의존성이다)
  const png = encodePNG(sheetWidth, h * rows, out);
  const sharp = await import("sharp").then((module) => module.default).catch(() => null);
  const small = sharp ? await sharp(Buffer.from(png)).png({ palette: true, compressionLevel: 9 }).toBuffer() : png;
  writeFileSync(join(output, `${sheet.id}.png`), small);
  console.log(`${sheet.id}: ${frames}장`);
}
