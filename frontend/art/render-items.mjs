// 아이템 그림을 public/items에 PNG로 뽑는다. pixelfx 저장소를 받아 둔 폴더를 넘긴다.
//   git clone https://github.com/patch-gg/pixelfx ../../pixelfx
//   node art/render-items.mjs ../../pixelfx
// 세 번째 인자를 주면 모든 그림을 한 장에 모은 확인용 PNG를 그 경로에 만든다.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ITEMS } from "../src/content/items.ts";
import { SIZE, createArt } from "./item-art.mjs";

const [pixelfxRoot, sheetPath] = process.argv.slice(2);
if (!pixelfxRoot) throw new Error("pixelfx 폴더 경로를 넘겨 주세요.");

const load = (path) => import(pathToFileURL(resolve(pixelfxRoot, path)).href);
const core = await load("src/core/index.js");
const { Layer } = await load("src/fx/pickups/_lib.js");
const { encodePNG } = await load("tools/lib/png.mjs");

const art = createArt({ core, Layer });

function pngOf(frame, background = null) {
  const rgba = new Uint8ClampedArray(frame.w * frame.h * 4);
  return encodePNG(frame.w, frame.h, core.composite(frame, rgba, background));
}

const output = resolve(import.meta.dirname, "../public/items");
mkdirSync(output, { recursive: true });
for (const item of ITEMS) {
  const frame = core.createFrame(SIZE, SIZE);
  art.draw(frame, 0, 0, item.code, item.price);
  writeFileSync(join(output, `${item.code}.png`), pngOf(frame));
}
console.log(`아이템 그림 ${ITEMS.length}개를 ${output}에 만들었습니다.`);

if (sheetPath) {
  const columns = 12;
  const rows = Math.ceil(ITEMS.length / columns);
  const gap = 4;
  const frame = core.createFrame(columns * (SIZE + gap) + gap, rows * (SIZE + gap) + gap);
  ITEMS.forEach((item, index) => {
    art.draw(frame, gap + (index % columns) * (SIZE + gap), gap + Math.floor(index / columns) * (SIZE + gap), item.code, item.price);
  });
  writeFileSync(sheetPath, pngOf(frame, core.hex("#efece6")));
}
