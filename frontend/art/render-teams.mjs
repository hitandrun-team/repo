// 구단과 학교 엠블럼을 public/teams에, 상점 엠블럼을 public/ui에 PNG로 뽑는다. pixelfx 저장소를 받아 둔 폴더를 넘긴다.
//   git clone https://github.com/patch-gg/pixelfx ../../pixelfx
//   node art/render-teams.mjs ../../pixelfx
// 세 번째 인자를 주면 모든 그림을 한 장에 모은 확인용 PNG를 그 경로에 만든다.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ALL_PRO_TEAMS, FUTURES_ONLY_TEAMS, JAPAN_FARM_ONLY_TEAMS, SCHOOLS } from "../src/content/teams.ts";
import { JAPAN_SCHOOLS } from "../src/content/japanSchools.ts";
import { SIZE, createTeamArt } from "./team-art.mjs";

const [pixelfxRoot, sheetPath] = process.argv.slice(2);
if (!pixelfxRoot) throw new Error("pixelfx 폴더 경로를 넘겨 주세요.");

const load = (path) => import(pathToFileURL(resolve(pixelfxRoot, path)).href);
const core = await load("src/core/index.js");
const { Layer } = await load("src/fx/pickups/_lib.js");
const { encodePNG } = await load("tools/lib/png.mjs");

const art = createTeamArt({ core, Layer });
const teams = [...ALL_PRO_TEAMS, ...FUTURES_ONLY_TEAMS, ...JAPAN_FARM_ONLY_TEAMS, ...SCHOOLS, ...JAPAN_SCHOOLS];

function pngOf(frame, background = null) {
  const rgba = new Uint8ClampedArray(frame.w * frame.h * 4);
  return encodePNG(frame.w, frame.h, core.composite(frame, rgba, background));
}

const output = resolve(import.meta.dirname, "../public/teams");
mkdirSync(output, { recursive: true });
for (const team of teams) {
  const frame = core.createFrame(SIZE, SIZE);
  art.draw(frame, 0, 0, team.code, team.league);
  writeFileSync(join(output, `${team.code}.png`), pngOf(frame));
}
console.log(`엠블럼 ${teams.length}개를 ${output}에 만들었습니다.`);

// 화면에 쓰는 그림
const uiOutput = resolve(import.meta.dirname, "../public/ui");
mkdirSync(uiOutput, { recursive: true });
for (const name of ["shop", "trophy"]) {
  const frame = core.createFrame(SIZE, SIZE);
  art.draw(frame, 0, 0, name, "UI");
  writeFileSync(join(uiOutput, `${name}.png`), pngOf(frame));
}

if (sheetPath) {
  const columns = 10;
  const rows = Math.ceil(teams.length / columns);
  const gap = 3;
  const frame = core.createFrame(columns * (SIZE + gap) + gap, rows * (SIZE + gap) + gap);
  teams.forEach((team, index) => {
    art.draw(frame, gap + (index % columns) * (SIZE + gap), gap + Math.floor(index / columns) * (SIZE + gap), team.code, team.league);
  });
  writeFileSync(sheetPath, pngOf(frame, core.hex("#efece6")));
}
