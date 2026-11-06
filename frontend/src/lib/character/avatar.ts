// SD(머리가 큰) 픽셀 선수 그림. 2~2.5등신으로, 몸의 부위를 레이어처럼 쌓아서 그린다.
// 색을 팔레트로 받아서 외형을 고르면 바로 반영된다. 투수와 타자가 같은 머리와 몸을 쓴다.
// 픽셀 버퍼에만 그리므로 브라우저 없이도 돌아간다. 화면에 올리는 일은 PlayerAvatar가 한다.

import { BATS, BODIES, GLOVES, HAIR_COLORS, SKIN_TONES, UNIFORMS, type Ramp } from "@/content/appearance";
import type { BatterGear, CreationInput, Look, PitcherGear, Player, PlayerType } from "@/engine";
import {
  capsule,
  color,
  createPixels,
  digits,
  disc,
  ellipse,
  line,
  overlay,
  poly,
  put,
  rect,
  stamp,
  type Pixels,
  type Point,
} from "./pixels";
import type { Pose } from "./poses";

export const AVATAR_WIDTH = 144;
export const AVATAR_HEIGHT = 152;

// 자세 좌표는 104칸 기준이라 공과 배트가 나갈 자리를 남기고 가운데로 옮긴다
const OFFSET_X = 20;
const GROUND = 146;
const BAT_LENGTH = 60;

export type AvatarSpec = {
  playerType: PlayerType;
  look: Look;
  gear: BatterGear | PitcherGear;
  // 왼손잡이(좌투, 좌타)는 그림을 뒤집는다
  left: boolean;
};

type Colors = [number, number, number];

type Palette = {
  skin: Colors;
  skinLine: number;
  hair: Colors;
  jersey: Colors;
  jerseyFold: number;
  pants: Colors;
  pantsFold: number;
  trim: Colors;
  cap: Colors;
  capMark: number;
};

const INK = color("#1a1310");
const WHITE = color("#ffffff");
const SHOE: Colors = [color("#111116"), color("#2d2d35"), color("#55555f")];
const STRIPE = color("#e9e6dc");
const EYE: Colors = [color("#0e3236"), color("#1d6468"), color("#3f9ca0")];
const BATTING_GLOVE: Colors = [color("#b3b5bc"), color("#e6e7ea"), color("#ffffff")];
const BALL: Colors = [color("#c9c5ba"), color("#f4f1e8"), color("#ffffff")];
const SEAM = color("#c8323a");
const MOUTH: [number, number] = [color("#c9784f"), color("#d8926a")];

function colors(ramp: Ramp): Colors {
  return [color(ramp[0]), color(ramp[1]), color(ramp[2])];
}

function darker(c: number, k: number): number {
  const r = (c & 0xff) * k;
  const g = ((c >> 8) & 0xff) * k;
  const b = ((c >> 16) & 0xff) * k;
  return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
}

function paletteOf(look: Look): Palette {
  const uniform = UNIFORMS[look.uniform];
  const skin = colors(SKIN_TONES[look.skin].ramp);
  const jersey = colors(uniform.jersey);
  const pants = colors(uniform.pants);
  return {
    skin,
    skinLine: darker(skin[0], 0.82),
    hair: colors(HAIR_COLORS[look.hairColor].ramp),
    jersey,
    jerseyFold: darker(jersey[0], 0.88),
    pants,
    pantsFold: darker(pants[0], 0.88),
    trim: colors(uniform.trim),
    cap: colors(uniform.cap),
    capMark: color(uniform.mark),
  };
}

// 그린 모양을 왼쪽 위가 밝고 오른쪽 아래가 어둡게 칠한다. 맨 가장자리는 한 단계 더 어둡게 해서 둥근 느낌을 낸다
function cel(q: Pixels, c: Colors, shadow: number, light: number): void {
  const { width, height, data } = q;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[y * width + x] !== 0;
  const deep = darker(c[0], 0.82);
  const out = new Uint32Array(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!inside(x, y)) continue;
      let tone = c[1];
      if (!inside(x + 1, y + 1) || !inside(x + 1, y)) tone = deep;
      else if (!inside(x + shadow, y + shadow) || !inside(x + shadow, y)) tone = c[0];
      else if (!inside(x - light, y - light) || !inside(x, y - light)) tone = c[2];
      out[y * width + x] = tone;
    }
  }
  data.set(out);
}

type Board = {
  figure: Pixels;
  // 한 부위를 그리고 명암을 넣은 뒤 외곽선을 둘러 올린다
  part: (c: Colors, draw: (q: Pixels, base: number) => void, shadow?: number, light?: number) => void;
  // 명암 없이 외곽선만 둘러 올린다
  raw: (draw: (q: Pixels) => void) => void;
};

function createBoard(figure: Pixels, scratch: Pixels): Board {
  return {
    figure,
    part(c, draw, shadow = 3, light = 2) {
      scratch.data.fill(0);
      draw(scratch, c[1]);
      cel(scratch, c, shadow, light);
      stamp(figure, scratch, INK);
    },
    raw(draw) {
      scratch.data.fill(0);
      draw(scratch);
      stamp(figure, scratch, INK);
    },
  };
}

// 모자 글자
const H_MARK = [
  "XXXXX.XXXXX",
  ".XXX...XXX.",
  ".XXX...XXX.",
  ".XXX...XXX.",
  ".XXXXXXXXX.",
  ".XXXXXXXXX.",
  ".XXX...XXX.",
  ".XXX...XXX.",
  ".XXX...XXX.",
  "XXXXX.XXXXX",
];

function sprite(p: Pixels, rows: string[], x: number, y: number, tones: Record<string, number>): void {
  rows.forEach((row, j) => {
    [...row].forEach((cell, i) => {
      if (tones[cell]) put(p, x + i, y + j, tones[cell]);
    });
  });
}

// 눈 그림. K 외곽선, W 흰자, D 짙은 눈동자, T 눈동자, G 작은 빛.
// 위 눈꺼풀은 굵고 곧게, 아래는 선 없이 끝낸다. 동그랗게 부풀리지 않고 세로로 긴 눈으로 그린다
const EYES = [
  // 차분한 눈
  {
    near: ["KKKKKKKKKK", "KKKKKKKKKK", ".WWWKKKK..", ".WWWKGKK..", ".WWWKKKK..", ".WWWKKKK..", ".WWWDDDD..", ".WWTTTTT..", "..WTTTT..."],
    far: ["KKKKKKK", "KKKKKKK", ".KKKKW.", ".KGKKW.", ".KKKKW.", ".KKKKW.", ".DDDDW.", ".TTTTW.", "..TT..."],
  },
  // 매서운 눈: 눈꺼풀이 코 쪽으로 내려온다
  {
    near: ["KKKK......", "KKKKKKK...", ".WKKKKKKKK", ".WWWKKKKKK", ".WWWKGKK..", ".WWWKKKK..", ".WWWDDDD..", ".WWTTTTT..", "..WTTTT..."],
    far: ["....KKK", "..KKKKK", "KKKKKK.", "KKKKKW.", ".KGKKW.", ".KKKKW.", ".DDDDW.", ".TTTTW.", "..TT..."],
  },
];

function hairBack(q: Pixels, x: number, y: number, brim: number, style: number, c: number): void {
  poly(q, [[x - 25, brim], [x - 8, brim], [x - 10, y + 9], [x - 15, y + 12], [x - 20, y + 9], [x - 25, y + 3], [x - 26, y - 3]], c);
  if (style === 1) {
    poly(q, [[x - 22, y - 6], [x - 33, y - 8], [x - 26, y - 2], [x - 34, y + 2], [x - 26, y + 5], [x - 31, y + 11], [x - 18, y + 9]], c);
  } else if (style === 2) {
    [[-26, -5], [-29, 1], [-26, 7], [-20, 11], [-13, 13]].forEach(([dx, dy]) => disc(q, x + dx, y + dy, 4.5, c));
  } else if (style === 3) {
    poly(q, [[x - 26, brim], [x - 8, brim], [x - 8, y + 26], [x - 18, y + 28], [x - 27, y + 20]], c);
  }
}

function hairFront(q: Pixels, x: number, y: number, brim: number, style: number, c: number): void {
  if (style === 2) {
    poly(q, [[x - 24, brim - 2], [x + 25, brim - 2], [x + 25, y - 6], [x - 22, y - 6]], c);
    [[-20, -4], [-13, -5], [-6, -6], [1, -6], [8, -6], [15, -6], [21, -4]].forEach(([dx, dy]) => disc(q, x + dx, y + dy, 3.6, c));
    return;
  }
  const tips: Point[] =
    style === 1
      ? [[x + 24, y - 3], [x + 24, y + 4], [x + 21, y - 4], [x + 18, y + 1], [x + 15, y - 8], [x + 11, y - 1], [x + 8, y - 8], [x + 4, y], [x + 1, y - 8], [x - 3, y + 1], [x - 7, y - 8], [x - 11, y + 4], [x - 14, y - 6], [x - 20, y + 3]]
      : [[x + 24, y - 3], [x + 23, y + 3], [x + 21, y - 3], [x + 18, y - 3], [x + 15, y - 8], [x + 11, y - 3], [x + 8, y - 7], [x + 4, y - 3], [x + 1, y - 8], [x - 3, y - 2], [x - 7, y - 7], [x - 11, y + 2], [x - 14, y - 6], [x - 20, y + 1]];
  poly(q, [[x - 24, brim - 2], [x + 25, brim - 2], ...tips], c);
}

// 머리. (x, y)는 얼굴 가운데다. 투수와 타자가 같은 머리를 쓴다
function head(board: Board, p: Palette, look: Look, x: number, y: number, helmet: boolean): void {
  const { skin, skinLine, hair, cap } = p;
  const brim = y - 12;
  const f = board.figure;

  board.part(hair, (q, c) => hairBack(q, x, y, brim, look.hair, c), 2, 1);

  // 얼굴과 목. 한 덩어리로 그려서 사이에 선이 생기지 않는다. 턱은 시선 쪽으로 좁아진다
  board.raw((q) => {
    poly(q, [[x - 19, brim], [x + 21, brim], [x + 21, y + 8], [x + 17, y + 12], [x + 12, y + 15], [x + 4, y + 15], [x - 5, y + 11], [x - 12, y + 7], [x - 17, y + 3], [x - 19, y]], skin[1]);
    poly(q, [[x - 4, y + 10], [x + 10, y + 13], [x + 10, y + 21], [x - 4, y + 21]], skin[1]);
  });
  // 턱 아래 그늘: 선 대신 어두운 살색으로 턱선을 보여 준다
  poly(f, [[x - 4, y + 11], [x + 4, y + 15], [x + 10, y + 15], [x + 10, y + 18], [x - 4, y + 15]], skin[0]);
  rect(f, x + 20, brim + 2, 1, 18, skin[0]);
  board.part(skin, (q, c) => ellipse(q, x - 15, y + 3, 4.5, 6, c), 2, 1);
  rect(f, x - 16, y + 1, 2, 5, skinLine);
  rect(f, x - 15, y + 6, 1, 1, skinLine);

  const eyes = EYES[look.face];
  const tones = { K: INK, W: BALL[2], D: EYE[0], T: EYE[1], G: BALL[0] };
  sprite(f, eyes.near, x - 2, y - 2, tones);
  sprite(f, eyes.far, x + 13, y - 2, tones);

  // 코와 입: 작고 단순하게
  rect(f, x + 13, y + 7, 1, 2, skinLine);
  rect(f, x + 6, y + 11, 6, 1, MOUTH[0]);
  rect(f, x + 7, y + 12, 4, 1, MOUTH[1]);

  // 앞머리: 모자 아래로 내려오고 사이로 이마가 보인다
  board.part(hair, (q, c) => hairFront(q, x, y, brim, look.hair, c), 2, 1);
  [[-19, -2], [-14, -7], [-8, -9], [2, -9], [9, -9], [16, -9]].forEach(([dx, dy]) => line(f, [x + dx, brim + 3], [x + dx, y + dy], hair[2]));

  if (helmet) {
    board.part(cap, (q, c) => {
      ellipse(q, x - 2, brim - 3, 26, 22, c);
      for (let row = 2; row < 80; row++) rect(q, 0, brim + row, q.width, 1, 0);
      // 귀를 덮는 둥근 귀마개
      ellipse(q, x - 18, y + 1, 11, 12, c);
    }, 4, 2);
    ellipse(f, x - 18, y + 1, 3.5, 4.5, INK);
    ellipse(f, x - 19, y, 2, 2.5, darker(cap[0], 0.6));
    line(f, [x - 18, brim - 15], [x - 6, brim - 21], cap[2]);
    line(f, [x - 19, brim - 13], [x - 15, brim - 15], cap[2]);
  } else {
    board.part(cap, (q, c) => {
      ellipse(q, x, brim - 3, 24, 21, c);
      for (let row = 2; row < 80; row++) rect(q, 0, brim + row, q.width, 1, 0);
    }, 4, 2);
    line(f, [x - 9, brim - 22], [x - 14, brim + 1], cap[0]);
    line(f, [x - 8, brim - 22], [x - 13, brim + 1], cap[2]);
    line(f, [x + 10, brim - 21], [x + 13, brim - 6], cap[0]);
    rect(f, x - 3, brim - 24, 6, 1, cap[2]);
    rect(f, x - 23, brim, 24, 1, cap[0]);
    line(f, [x - 18, brim - 15], [x - 12, brim - 20], cap[2]);
    line(f, [x - 4, brim - 21], [x + 2, brim - 22], cap[2]);
  }

  // 챙
  board.part(cap, (q, c) => {
    poly(q, [[x + 2, brim + 1], [x + 14, brim - 4], [x + 26, brim - 3], [x + 33, brim + 1], [x + 33, brim + 4], [x + 20, brim + 3], [x + 6, brim + 5]], c);
  }, 2, 1);
  line(f, [x + 6, brim + 5], [x + 32, brim + 4], cap[0]);
  sprite(f, H_MARK.map((row) => row.replaceAll("X", "S")), x + 4, brim - 17, { S: cap[0] });
  sprite(f, H_MARK, x + 4, brim - 18, { X: p.capMark });
}

// 옷깃. 목 아래를 V자로 덮어서 목이 옷 안으로 들어가게 한다. (x, y)는 얼굴 가운데다
function collar(f: Pixels, p: Palette, x: number, y: number): void {
  poly(f, [[x - 6, y + 18], [x + 12, y + 18], [x + 4, y + 26]], p.trim[1]);
  line(f, [x - 6, y + 17], [x + 3, y + 25], p.jersey[2]);
  line(f, [x + 12, y + 17], [x + 4, y + 25], p.jersey[0]);
  line(f, [x - 7, y + 17], [x + 3, y + 26], INK);
  line(f, [x + 13, y + 17], [x + 4, y + 26], INK);
}

// 신발. (x, y)는 밑창 가운데다. dir은 앞코 방향이다 (-1 왼쪽, 1 오른쪽)
function shoe(board: Board, x: number, y: number, dir: number): void {
  const at = (dx: number, dy: number): Point => [x + dx * dir, y + dy];
  board.part(SHOE, (q, c) => poly(q, [at(14, -1), at(-13, -1), at(-13, -11), at(-3, -14), at(5, -10), at(13, -7)], c), 2, 1);
  const f = board.figure;
  capsule(f, at(-7, -11), at(-4, -6), 0.9, STRIPE);
  capsule(f, at(-2, -10), at(1, -5), 0.9, STRIPE);
  rect(f, x - 13, y - 2, 27, 1, SHOE[2]);
  [-9, -1, 8].forEach((dx) => {
    const [cx, cy] = at(dx, 0);
    rect(f, cx - 2, cy, 4, 1, INK);
  });
}

function leg(board: Board, p: Palette, hip: Point, knee: Point, foot: Point, dir: number, width: number, stirrup: boolean): void {
  const ankle: Point = [foot[0] - dir * 3, foot[1] - 10];
  const calf: Point = [knee[0] + (ankle[0] - knee[0]) * 0.45, knee[1] + (ankle[1] - knee[1]) * 0.45];
  const f = board.figure;
  board.part(p.trim, (q, c) => capsule(q, calf, ankle, 6.2 + width * 0.3, c, 5.6));
  if (stirrup) rect(f, ankle[0] - 5, ankle[1] - 3, 10, 3, STRIPE);
  shoe(board, foot[0], foot[1], dir);
  board.part(p.pants, (q, c) => {
    capsule(q, hip, knee, 9 + width * 0.4, c, 7.6 + width * 0.3);
    capsule(q, knee, calf, 7.6 + width * 0.3, c, 6.6 + width * 0.3);
  });
  // 무릎과 허벅지의 주름
  const mid: Point = [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2];
  line(f, [mid[0] - 4, mid[1] - 2], [mid[0] + 3, mid[1] + 2], p.pantsFold);
  line(f, [knee[0] - 4, knee[1] + 1], [knee[0] + 3, knee[1] + 2], p.pantsFold);
}

function torso(board: Board, p: Palette, chest: Point, hip: Point, width: number): void {
  const half = 14 + width;
  const waist = 13 + width / 2;
  const f = board.figure;
  const length = Math.hypot(chest[0] - hip[0], chest[1] - hip[1]) || 1;
  const px = (chest[1] - hip[1]) / length;
  const py = -(chest[0] - hip[0]) / length;
  const side = (center: Point, size: number): [Point, Point] => [
    [center[0] + px * size, center[1] + py * size],
    [center[0] - px * size, center[1] - py * size],
  ];
  const [chestA, chestB] = side([chest[0], chest[1] - 6], half);
  const [hipA, hipB] = side(hip, waist);

  board.part(p.jersey, (q, c) => {
    poly(q, [chestA, chestB, hipB, hipA], c);
    disc(q, chestA[0], chestA[1] + 3, 4, c);
    disc(q, chestB[0], chestB[1] + 3, 4, c);
  });

  // 턱 아래 그늘, 단추 줄, 주름
  poly(f, [[chest[0] - 12, chest[1] - 9], [chest[0] + 12, chest[1] - 10], [chest[0] + 13, chest[1] - 6], [chest[0] - 10, chest[1] - 4]], p.jersey[0]);
  line(f, [chest[0] + 3, chest[1] - 2], [hip[0] + 3, hip[1] - 4], p.trim[1]);
  line(f, [chest[0] + 5, chest[1] - 2], [hip[0] + 5, hip[1] - 4], p.jerseyFold);
  [5, 11, 17].forEach((dy) => put(f, chest[0] + 2, chest[1] + dy, p.trim[0]));
  line(f, [chest[0] - 10, chest[1] + 4], [hip[0] - 7, hip[1] - 6], p.jerseyFold);

  // 허리띠
  const beltA = side(hip, waist);
  capsule(f, beltA[0], beltA[1], 1.8, p.trim[1]);
  line(f, [hip[0] - waist + 1, hip[1] - 2], [hip[0] + waist - 1, hip[1] - 2], p.trim[2]);
  rect(f, hip[0] - 7, hip[1] - 2, 3, 4, INK);
  rect(f, hip[0] + 4, hip[1] - 2, 3, 4, INK);
}

// 팔. 어깨 쪽만 반소매이고 나머지는 긴팔 언더셔츠다
function arm(board: Board, p: Palette, shoulder: Point, elbow: Point, hand: Point, width: number): void {
  const r = 5.4 + width * 0.3;
  const sleeve: Point = [shoulder[0] + (elbow[0] - shoulder[0]) * 0.4, shoulder[1] + (elbow[1] - shoulder[1]) * 0.4];
  board.part(p.trim, (q, c) => {
    capsule(q, shoulder, elbow, r, c);
    capsule(q, elbow, hand, r, c, r - 0.8);
  });
  board.part(p.jersey, (q, c) => capsule(q, shoulder, sleeve, r + 1, c, r + 0.6));
}

function skinHand(board: Board, p: Palette, [x, y]: Point): void {
  board.part(p.skin, (q, c) => disc(q, x, y, 5.5, c), 2, 1);
}

// 글러브. (x, y)는 손바닥 가운데다. 손가락이 위쪽을 향한다
function glove(board: Board, ramp: Ramp, jersey: Colors, [x, y]: Point): void {
  const leather = colors(ramp);
  const lace = darker(leather[0], 0.65);
  board.part(leather, (q, c) => {
    ellipse(q, x, y + 2, 12, 10, c);
    [[-9, -6], [-3, -9], [3, -9], [9, -6]].forEach(([dx, dy]) => capsule(q, [x + dx, y + dy], [x + dx * 0.8, y + 2], 3.4, c));
    capsule(q, [x + 11, y + 3], [x + 14, y - 3], 3, c);
  });
  const f = board.figure;
  [-6, 0, 6].forEach((dx) => line(f, [x + dx, y - 10], [x + dx * 0.8, y + 1], lace));
  ellipse(f, x, y + 3, 7.5, 6, leather[0]);
  ellipse(f, x - 1, y + 2, 6, 4.5, leather[1]);
  for (let i = -6; i <= 6; i += 3) line(f, [x + i - 2, y + 7], [x + i + 2, y - 2], leather[0]);
  for (let dx = -9; dx <= 9; dx += 3) put(f, x + dx, y + 10 - Math.abs(dx) * 0.3, jersey[1]);
}

// 타격 장갑. (x, y)는 손 가운데다
function battingGlove(board: Board, p: Palette, [x, y]: Point): void {
  board.part(BATTING_GLOVE, (q, c) => {
    ellipse(q, x, y, 8.5, 6.5, c);
    [-6, -2, 2, 6].forEach((dx) => capsule(q, [x + dx, y - 5], [x + dx, y], 1.8, c));
  }, 2, 1);
  const f = board.figure;
  [-4, 0, 4].forEach((dx) => line(f, [x + dx, y - 6], [x + dx, y - 1], INK));
  line(f, [x - 7, y + 1], [x + 6, y + 1], BATTING_GLOVE[0]);
  rect(f, x + 3, y + 4, 5, 2, p.trim[1]);
}

function bat(board: Board, hand: Point, angle: number, ramp: Ramp): void {
  const c3 = colors(ramp);
  const radians = (angle * Math.PI) / 180;
  const along = (distance: number): Point => [hand[0] + Math.cos(radians) * distance, hand[1] + Math.sin(radians) * distance];
  board.part(c3, (q, c) => {
    capsule(q, along(-13), along(BAT_LENGTH), 1.8, c, 4.6);
    disc(q, along(-14)[0], along(-14)[1], 3, c);
  }, 2, 2);
  line(board.figure, along(16), along(BAT_LENGTH - 4), c3[0]);
}

function ballSprite(board: Board, x: number, y: number): void {
  board.part(BALL, (q, c) => disc(q, x, y, 6.5, c), 2, 1);
  [[-4, -2], [-4, 0], [-3, 2], [-1, 4], [1, 5]].forEach(([dx, dy]) => put(board.figure, x + dx, y + dy, SEAM));
}

function drawField(p: Pixels, isBatter: boolean): void {
  const { width } = p;
  rect(p, 0, 0, width, 34, color("#d7e6ee"));
  rect(p, 0, 34, width, 30, color("#e4eef1"));
  [[30, 18], [112, 12]].forEach(([x, y]) => {
    ellipse(p, x, y, 13, 4, color("#f4f8f8"));
    ellipse(p, x + 8, y - 3, 7, 4, color("#f4f8f8"));
  });
  // 관중석
  rect(p, 0, 64, width, 22, color("#c7cdc8"));
  for (let y = 66; y < 85; y += 3) {
    for (let x = (y % 2) * 2; x < width; x += 4) put(p, x, y, color(x % 8 === 0 ? "#b9a98f" : "#aeb6ae"));
  }
  rect(p, 0, 86, width, 3, color("#86a198"));
  // 조명탑
  [[10, 36], [122, 36]].forEach(([x, y]) => {
    rect(p, x + 4, y + 10, 2, 22, color("#a8afb0"));
    rect(p, x - 1, y, 12, 10, color("#c2c9ca"));
    for (let i = 0; i < 4; i++) rect(p, x + i * 3, y + 2, 2, 6, color("#eef2f0"));
  });
  // 잔디와 흙
  for (let y = 89; y < 152; y += 9) rect(p, 0, y, width, 9, color((y / 9) % 2 < 1 ? "#b4c7a4" : "#aabf99"));
  ellipse(p, 72, 152, 84, 22, color("#cfae88"));
  ellipse(p, 72, 153, 72, 16, color("#d6b893"));
  if (isBatter) poly(p, [[66, 146], [78, 146], [78, 149], [72, 152], [66, 149]], color("#f4f1e8"));
  else rect(p, 62, 145, 20, 2, color("#f4f1e8"));
}

// 공이 날아가는 궤적. 작은 잔상만 남긴다
function drawBallFlight(p: Pixels, [x0, y0]: Point, flight: number): void {
  const x = x0 + flight * 70;
  const y = y0 - flight * 4;
  for (let i = 3; i >= 1; i--) put(p, x - i * 4, y + i * 0.2, BALL[1]);
  disc(p, x, y, 2.4, WHITE);
  put(p, x, y, SEAM);
}

function drawFigure(figure: Pixels, scratch: Pixels, spec: AvatarSpec, raw: Pose): void {
  const { look, playerType, gear } = spec;
  const isBatter = playerType === "batter";
  const p = paletteOf(look);
  const width = BODIES[look.body].width;
  const board = createBoard(figure, scratch);
  const at = ([x, y]: Point): Point => [Math.round(x) + OFFSET_X, Math.round(y)];

  const headAt = at(raw.head);
  const chest = at(raw.chest);
  const hip = at(raw.hip);
  const nearHand = at(raw.nearHand);
  const farHand = at(raw.farHand);
  // 타자는 두 손이 배트 쪽에 모여서 앞쪽 어깨도 그쪽으로 당겨진다
  const nearShoulder: Point = [chest[0] + (isBatter ? 1 : 10 + width), chest[1] - 2];
  const farShoulder: Point = [chest[0] - 10 - width, chest[1] - 2];

  const leadLeg = () => leg(board, p, hip, at(raw.leadKnee), at(raw.leadFoot), raw.leadDir, width, isBatter);
  const backLeg = () => leg(board, p, hip, at(raw.backKnee), at(raw.backFoot), raw.backDir, width, isBatter);

  // 공을 든 팔 (타자는 배트 위쪽 팔)
  const farArm = () => {
    arm(board, p, farShoulder, at(raw.farElbow), farHand, width);
    if (isBatter) {
      battingGlove(board, p, farHand);
    } else {
      skinHand(board, p, farHand);
      if (raw.ballFlight === 0) ballSprite(board, farHand[0] + 3, farHand[1] - 6);
    }
  };

  // 글러브 쪽 팔 (타자는 배트 아래쪽 팔)
  const nearArm = () => {
    arm(board, p, nearShoulder, at(raw.nearElbow), nearHand, width);
    if (isBatter) battingGlove(board, p, nearHand);
    else glove(board, GLOVES[(gear as PitcherGear).glove].ramp, p.jersey, nearHand);
  };

  ellipse(figure, hip[0], GROUND + 1, 30, 3, color("#8f7a60"));

  if (!raw.leadInFront) leadLeg();
  backLeg();
  if (raw.leadInFront && raw.leadFoot[1] >= GROUND) leadLeg();
  if (isBatter) bat(board, nearHand, raw.batAngle, BATS[(gear as BatterGear).bat].ramp);
  if (!raw.farInFront) farArm();
  torso(board, p, chest, hip, width);
  if (raw.leadInFront && raw.leadFoot[1] < GROUND) leadLeg();

  head(board, p, look, headAt[0], headAt[1], isBatter);
  collar(figure, p, headAt[0], headAt[1]);

  if (raw.farInFront) farArm();
  nearArm();

  if (raw.ballFlight > 0) drawBallFlight(figure, [farHand[0] + 4, farHand[1] - 4], raw.ballFlight);
}

// 등번호는 뒤집히면 안 돼서 그림을 올린 뒤에 그린다
function drawNumber(p: Pixels, spec: AvatarSpec, pose: Pose): void {
  const { look, left } = spec;
  const text = String(look.number);
  const textWidth = text.length * 4 - 1;
  const x = Math.round(pose.chest[0]) + OFFSET_X + 6;
  const at = left ? AVATAR_WIDTH - x - textWidth : x;
  digits(p, at, Math.round(pose.chest[1]) + 3, look.number, color(UNIFORMS[look.uniform].trim[1]));
}

export type DrawOptions = { background: boolean };

export function createAvatarBuffers() {
  return {
    frame: createPixels(AVATAR_WIDTH, AVATAR_HEIGHT),
    figure: createPixels(AVATAR_WIDTH, AVATAR_HEIGHT),
    scratch: createPixels(AVATAR_WIDTH, AVATAR_HEIGHT),
  };
}

export type AvatarBuffers = ReturnType<typeof createAvatarBuffers>;

export function drawAvatar(buffers: AvatarBuffers, spec: AvatarSpec, pose: Pose, { background }: DrawOptions): Pixels {
  const { frame, figure, scratch } = buffers;
  frame.data.fill(0);
  figure.data.fill(0);
  if (background) drawField(frame, spec.playerType === "batter");

  drawFigure(figure, scratch, spec, pose);
  overlay(frame, figure, spec.left);
  drawNumber(frame, spec, pose);
  return frame;
}

// 저장된 선수에서 그림 정보를 꺼낸다. 양타는 오른쪽 타석으로 보여 준다
export function specOfPlayer(player: Player): AvatarSpec {
  const left = player.playerType === "batter" ? player.bats === "left" : player.throws === "left";
  return { playerType: player.playerType, look: player.look, gear: player.gear, left };
}

// 생성 화면의 입력에서 그림 정보를 꺼낸다. side는 양타일 때 미리 볼 타석이다
export function specOfInput(input: CreationInput, side: "right" | "left"): AvatarSpec {
  const { playerType, look, gear, bats, throws } = input;
  const batting = bats === "switch" ? side : bats;
  return {
    playerType,
    look,
    gear: playerType === "batter" ? gear.batter : gear.pitcher,
    left: playerType === "batter" ? batting === "left" : throws === "left",
  };
}
