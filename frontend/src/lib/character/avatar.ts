// SD(머리가 큰) 픽셀 선수 그림. 64×64 픽셀에 2~2.5등신으로, 몸의 부위를 레이어처럼 쌓아서 그린다.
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
  plot,
  poly,
  put,
  rect,
  stamp,
  type Pixels,
  type Point,
} from "./pixels";
import type { Pose } from "./poses";

export const AVATAR_WIDTH = 64;
export const AVATAR_HEIGHT = 64;

// 부위 좌표는 144칸 기준이고 한 픽셀이 2.25칸이다
const UNIT = 144 / AVATAR_WIDTH;
// 자세 좌표는 104칸 기준이라 공과 배트가 나갈 자리를 남기고 가운데로 옮긴다
const OFFSET_X = 20;
// 자세 좌표의 맨 위 8칸은 하늘이라 잘라 낸다
const TOP = 8;
const GROUND = 146;
const BAT_LENGTH = 60;

export type AvatarSpec = {
  playerType: PlayerType;
  look: Look;
  gear: BatterGear | PitcherGear;
  // 왼손잡이(좌투, 좌타)는 그림을 뒤집는다
  left: boolean;
  // 모자를 벗은 머리로 그린다. 헤어 고르는 칸에서 쓴다
  bareHead?: boolean;
  // 배트·글러브 대신 한 손으로 트로피를 높이 든다. MVP 축하 팝업에서 left: false와 함께 쓴다 (자세는 poses.ts의 TROPHY_POSES)
  holding?: "trophy";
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
const GOLD: Colors = [color("#9a6a12"), color("#e2a628"), color("#ffe07a")];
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

// 두 색을 섞는다. t가 0이면 a, 1이면 b
function blend(a: number, b: number, t: number): number {
  const mix = (shift: number) => Math.round(((a >> shift) & 0xff) * (1 - t) + ((b >> shift) & 0xff) * t);
  return (0xff000000 | (mix(16) << 16) | (mix(8) << 8) | mix(0)) >>> 0;
}

// 빡빡이는 머리카락이 아주 짧아 살이 비친다. 머리색과 살색을 반쯤 섞는다
function stubbleOf(hair: Colors, skin: Colors): Colors {
  return [blend(hair[0], skin[0], 0.4), blend(hair[1], skin[1], 0.45), blend(hair[2], skin[2], 0.5)];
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
  const { width, height, data, unit } = q;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[y * width + x] !== 0;
  const deep = darker(c[0], 0.82);
  // 명암 폭은 칸으로 받는다. 맨 가장자리 한 픽셀 안쪽에 그늘이 보이도록 한 픽셀을 더한다
  const dark = Math.round(shadow / unit) + 1;
  const bright = Math.max(1, Math.round(light / unit));
  const out = new Uint32Array(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!inside(x, y)) continue;
      let tone = c[1];
      if (!inside(x + 1, y + 1) || !inside(x + 1, y)) tone = deep;
      else if (!inside(x + dark, y + dark) || !inside(x + dark, y)) tone = c[0];
      else if (!inside(x - bright, y - bright) || !inside(x, y - bright)) tone = c[2];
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
const H_MARK = ["X...X", "X...X", "XXXXX", "X...X", "X...X"];

// 픽셀을 직접 찍는 작은 그림. (x, y)는 픽셀 자리다
function sprite(p: Pixels, rows: string[], x: number, y: number, tones: Record<string, number>): void {
  rows.forEach((row, j) => {
    [...row].forEach((cell, i) => {
      if (tones[cell]) plot(p, x + i, y + j, tones[cell]);
    });
  });
}

// 눈 그림. K 외곽선, W 흰자, D 짙은 눈동자, T 눈동자, G 작은 빛.
// 앞머리가 맨 윗줄을 덮을 수 있어서, 눈 모양은 그 아래 줄에서 드러나게 그린다.
// 얼굴은 차분한 눈 하나로 통일했다: 눈꺼풀이 곧고 눈동자가 세로로 길다
const EYES = {
  near: ["....", "KKKK", "WKGK", "WDDK", ".TT."],
  far: ["...", "KKK", "KGW", "DDW", "TT."],
};

// 뒤통수와 뒷머리. 모자를 써도 귀 뒤로 보이는 부분이라 머리 모양의 차이가 여기서 드러난다
function hairBack(q: Pixels, x: number, y: number, brim: number, style: number, c: number): void {
  if (style === 1) {
    // 빡빡이: 아주 짧게 밀어서 뒤통수에 얇게 붙고 귀 위에서 끝난다
    poly(q, [[x - 25, brim], [x - 11, brim], [x - 12, y - 6], [x - 18, y - 5], [x - 24, y - 7], [x - 26, y - 9]], c);
    return;
  }
  poly(q, [[x - 25, brim], [x - 8, brim], [x - 10, y + 9], [x - 15, y + 12], [x - 20, y + 9], [x - 25, y + 3], [x - 26, y - 3]], c);
  if (style === 2) {
    // 웨이브: 목덜미에서 안쪽으로 말린다
    poly(q, [[x - 26, y - 6], [x - 31, y + 2], [x - 28, y + 9], [x - 31, y + 15], [x - 24, y + 21], [x - 14, y + 19], [x - 9, y + 13], [x - 15, y + 12], [x - 20, y + 13], [x - 21, y + 7]], c);
  } else if (style === 3) {
    // 장발: 어깨까지 내려와 끝이 살짝 바깥으로 뻗친다
    poly(q, [[x - 27, y - 10], [x - 10, y - 2], [x - 8, y + 18], [x - 13, y + 29], [x - 22, y + 33], [x - 35, y + 35], [x - 29, y + 26], [x - 29, y + 10]], c);
  }
}

function hairFront(q: Pixels, x: number, y: number, brim: number, style: number, c: number): void {
  if (style === 1) {
    // 빡빡이: 앞머리 없이 관자놀이에만 짧은 머리가 보인다
    poly(q, [[x - 24, brim - 2], [x - 12, brim - 2], [x - 13, brim + 3], [x - 24, brim + 4]], c);
    return;
  }
  if (style === 2) {
    // 웨이브: 앞머리가 물결처럼 내려온다
    poly(q, [[x - 24, brim - 2], [x + 25, brim - 2], [x + 25, y - 4], [x + 18, y - 1], [x + 12, y - 6], [x + 5, y - 2], [x - 1, y - 7], [x - 8, y - 3], [x - 14, y - 7], [x - 20, y - 2], [x - 24, y - 4]], c);
    return;
  }
  if (style === 3) {
    // 장발: 앞머리를 옆으로 넘긴다
    poly(q, [[x - 24, brim - 2], [x + 25, brim - 2], [x + 25, y - 3], [x + 17, y - 8], [x + 6, y - 9], [x - 8, y - 6], [x - 18, y + 1], [x - 24, y + 1]], c);
    return;
  }
  // 단정한 머리: 앞머리 끝이 들쭉날쭉하게 이마로 내려온다
  const tips: Point[] = [[x + 24, y - 3], [x + 23, y + 3], [x + 21, y - 3], [x + 18, y - 3], [x + 15, y - 8], [x + 11, y - 3], [x + 8, y - 7], [x + 4, y - 3], [x + 1, y - 8], [x - 3, y - 2], [x - 7, y - 7], [x - 11, y + 2], [x - 14, y - 6], [x - 20, y + 1]];
  poly(q, [[x - 24, brim - 2], [x + 25, brim - 2], ...tips], c);
}

// 모자를 벗었을 때 보이는 정수리. brim은 모자 챙이 오는 높이다
function hairTop(q: Pixels, x: number, brim: number, style: number, c: number): void {
  if (style === 1) {
    // 빡빡이: 부피 없이 둥근 두상을 따라 얇게 덮는다
    ellipse(q, x, brim + 2, 23, 14, c);
    rect(q, 0, brim + 3, q.width * q.unit, 80, 0);
    return;
  }
  ellipse(q, x, brim, 26, 19, c);
  rect(q, 0, brim + 3, q.width * q.unit, 80, 0);
  if (style === 2) {
    // 웨이브: 정수리가 부드럽게 물결친다
    poly(q, [[x - 27, brim + 2], [x - 29, brim - 9], [x - 23, brim - 14], [x - 20, brim - 21], [x - 11, brim - 20], [x - 5, brim - 25], [x + 5, brim - 21], [x + 13, brim - 24], [x + 20, brim - 17], [x + 27, brim - 13], [x + 28, brim + 2]], c);
  } else if (style === 3) {
    // 장발: 가르마를 타고 양옆으로 내린다
    poly(q, [[x - 27, brim + 2], [x - 25, brim - 12], [x - 14, brim - 20], [x + 2, brim - 21], [x + 18, brim - 18], [x + 27, brim - 8], [x + 27, brim + 2]], c);
  }
}

// 머리. (x, y)는 얼굴 가운데다. 투수와 타자가 같은 머리를 쓴다
function head(board: Board, p: Palette, look: Look, x: number, y: number, helmet: boolean, bare: boolean, neck = { left: -4, right: 10, bottom: 21 }): void {
  const { skin, skinLine, cap } = p;
  const hair = look.hair === 1 ? stubbleOf(p.hair, skin) : p.hair;
  const brim = y - 12;
  const f = board.figure;
  const cx = Math.round(x / UNIT);
  const cy = Math.round(y / UNIT);

  board.part(hair, (q, c) => hairBack(q, x, y, brim, look.hair, c), 2, 1);

  // 얼굴과 목. 한 덩어리로 그려서 사이에 선이 생기지 않는다. 턱은 시선 쪽으로 좁아진다
  board.raw((q) => {
    poly(q, [[x - 19, brim], [x + 21, brim], [x + 21, y + 8], [x + 17, y + 12], [x + 12, y + 15], [x + 4, y + 15], [x - 5, y + 11], [x - 12, y + 7], [x - 17, y + 3], [x - 19, y]], skin[1]);
    poly(q, [[x + neck.left, y + 10], [x + neck.right, y + 13], [x + neck.right, y + neck.bottom], [x + neck.left, y + neck.bottom]], skin[1]);
  });
  // 턱 아래 그늘: 선 대신 어두운 살색으로 턱선을 보여 준다
  poly(f, [[x - 4, y + 11], [x + 4, y + 15], [x + 10, y + 15], [x + 10, y + 18], [x - 4, y + 15]], skin[0]);
  rect(f, x + 20, brim + 2, 1, 18, skin[0]);
  board.part(skin, (q, c) => ellipse(q, x - 15, y + 3, 4.5, 6, c), 2, 1);
  rect(f, x - 16, y + 1, 1, 4, skinLine);

  const tones = { K: INK, W: BALL[2], D: EYE[0], T: EYE[1], G: BALL[0] };
  sprite(f, EYES.near, cx - 1, cy - 2, tones);
  sprite(f, EYES.far, cx + 6, cy - 2, tones);

  // 코와 입: 작고 단순하게
  plot(f, cx + 5, cy + 3, skinLine);
  rect(f, x + 6, y + 11, 6, 1, MOUTH[0]);

  // 앞머리: 모자 아래로 내려오고 사이로 이마가 보인다
  board.part(hair, (q, c) => hairFront(q, x, y - 2, brim, look.hair, c), 2, 1);

  if (bare) {
    board.part(hair, (q, c) => hairTop(q, x, brim, look.hair, c), 2, 1);
    return;
  }

  if (helmet) {
    board.part(cap, (q, c) => {
      ellipse(q, x - 2, brim - 3, 26, 22, c);
      rect(q, 0, brim + 2, q.width * q.unit, 80, 0);
      // 귀를 덮는 둥근 귀마개
      ellipse(q, x - 18, y + 1, 11, 12, c);
    }, 4, 2);
    ellipse(f, x - 18, y + 1, 3, 4, INK);
  } else {
    board.part(cap, (q, c) => {
      ellipse(q, x, brim - 3, 24, 21, c);
      rect(q, 0, brim + 2, q.width * q.unit, 80, 0);
    }, 4, 2);
    line(f, [x - 9, brim - 22], [x - 14, brim + 1], cap[0]);
  }

  // 챙
  board.part(cap, (q, c) => {
    poly(q, [[x + 2, brim + 1], [x + 14, brim - 4], [x + 26, brim - 3], [x + 33, brim + 1], [x + 33, brim + 4], [x + 20, brim + 3], [x + 6, brim + 5]], c);
  }, 2, 1);
  sprite(f, H_MARK, cx + 2, Math.round(brim / UNIT) - 8, { X: p.capMark });
}

// 옷깃. 목 아래를 V자로 덮어서 목이 옷 안으로 들어가게 한다. (x, y)는 얼굴 가운데다
function collar(f: Pixels, p: Palette, x: number, y: number): void {
  poly(f, [[x - 6, y + 18], [x + 12, y + 18], [x + 4, y + 26]], p.trim[1]);
  line(f, [x - 7, y + 17], [x + 3, y + 26], INK);
  line(f, [x + 13, y + 17], [x + 4, y + 26], INK);
}

// 신발. (x, y)는 발목 아래 밑창이다. 비스듬히 앞을 보는 짧은 신발로 그린다.
// tilt는 앞코가 아래로 처지는 각도다. 땅에서 뗀 발에 쓴다
function shoe(board: Board, x: number, y: number, dir: number, tilt: number): void {
  const radians = (tilt * Math.PI) / 180;
  const at = (dx: number, dy: number): Point => [
    x + (dx * Math.cos(radians) - dy * Math.sin(radians)) * dir,
    y + dx * Math.sin(radians) + dy * Math.cos(radians),
  ];
  board.part(SHOE, (q, c) => poly(q, [at(-8, 0), at(12, 0), at(13, -4), at(8, -8), at(4, -11), at(-7, -11)], c), 2, 1);
  const f = board.figure;
  line(f, at(-2, -9), at(0, -4), STRIPE);
  line(f, at(3, -8), at(5, -4), STRIPE);
}

function leg(board: Board, p: Palette, hip: Point, knee: Point, foot: Point, dir: number, tilt: number, width: number, stirrup: boolean): void {
  const ankle: Point = [foot[0], foot[1] - 9];
  const calf: Point = [knee[0] + (ankle[0] - knee[0]) * 0.45, knee[1] + (ankle[1] - knee[1]) * 0.45];
  const f = board.figure;
  board.part(p.trim, (q, c) => capsule(q, calf, ankle, 6.2 + width * 0.3, c, 5.6));
  if (stirrup) rect(f, ankle[0] - 5, ankle[1] - 3, 10, 3, STRIPE);
  shoe(board, foot[0], foot[1], dir, tilt);
  board.part(p.pants, (q, c) => {
    capsule(q, hip, knee, 9 + width * 0.4, c, 7.6 + width * 0.3);
    capsule(q, knee, calf, 7.6 + width * 0.3, c, 6.6 + width * 0.3);
  });
  // 무릎 주름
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

  // 턱 아래 그늘과 단추 줄
  poly(f, [[chest[0] - 12, chest[1] - 9], [chest[0] + 12, chest[1] - 10], [chest[0] + 13, chest[1] - 6], [chest[0] - 10, chest[1] - 4]], p.jersey[0]);
  line(f, [chest[0] + 3, chest[1] - 2], [hip[0] + 3, hip[1] - 4], p.trim[1]);

  // 허리띠
  const beltA = side(hip, waist);
  capsule(f, beltA[0], beltA[1], 1.8, p.trim[1]);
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
  [-5, 5].forEach((dx) => line(f, [x + dx, y - 9], [x + dx * 0.8, y - 2], lace));
  ellipse(f, x, y + 3, 6.5, 5, leather[0]);
}

// 배트를 감싸 쥔 주먹. angle은 배트 방향이다. 손가락이 배트를 가로질러 감싼다
function fist(board: Board, [x, y]: Point, angle: number): void {
  const radians = (angle * Math.PI) / 180;
  const along: Point = [Math.cos(radians), Math.sin(radians)];
  const across: Point = [-along[1], along[0]];
  const point = (a: number, b: number): Point => [x + along[0] * a + across[0] * b, y + along[1] * a + across[1] * b];
  board.part(BATTING_GLOVE, (q, c) => capsule(q, point(0, -3), point(0, 3), 4.4, c), 2, 1);
  line(board.figure, point(0, -4), point(0, 4), BATTING_GLOVE[0]);
}

function pointOnBat(hand: Point, angle: number, distance: number): Point {
  const radians = (angle * Math.PI) / 180;
  return [hand[0] + Math.cos(radians) * distance, hand[1] + Math.sin(radians) * distance];
}

// 배트. hand는 아래쪽 손이고, 손잡이 끝이 손 바로 아래로 조금 나온다
function bat(board: Board, hand: Point, angle: number, ramp: Ramp): void {
  const c3 = colors(ramp);
  const along = (distance: number) => pointOnBat(hand, angle, distance);
  board.part(c3, (q, c) => {
    capsule(q, along(-8), along(BAT_LENGTH), 1.8, c, 4.4);
    disc(q, along(-9)[0], along(-9)[1], 2.8, c);
  }, 2, 2);
  line(board.figure, along(26), along(BAT_LENGTH - 4), c3[0]);
}

// 우승 트로피. (cx, gy)는 손이 쥐는 기둥 자리다. 잔은 그 위, 받침은 그 아래에 있다
function trophy(board: Board, [cx, gy]: Point): void {
  const k = 1.3;
  const at = (dx: number, dy: number): Point => [cx + dx * k, gy + dy * k];
  board.part(GOLD, (q, c) => {
    poly(q, [at(-10, -20), at(10, -20), at(7, -12), at(2, -8), at(-2, -8), at(-7, -12)], c);
    capsule(q, at(-10, -18), at(-13, -13), 1.8, c);
    capsule(q, at(10, -18), at(13, -13), 1.8, c);
    rect(q, cx - 2 * k, gy - 8 * k, 4 * k, 8 * k, c);
    rect(q, cx - 7 * k, gy, 14 * k, 4 * k, c);
  });
}

function ballSprite(board: Board, x: number, y: number): void {
  board.part(BALL, (q, c) => disc(q, x, y, 5.5, c), 2, 1);
  [[-3, -2], [-2, 1]].forEach(([dx, dy]) => put(board.figure, x + dx, y + dy, SEAM));
}

// 배경은 칸이 아니라 픽셀 단위로 그린다
function drawField(frame: Pixels, isBatter: boolean): void {
  const p: Pixels = { ...frame, unit: 1 };
  const { width } = p;
  rect(p, 0, 0, width, 12, color("#d7e6ee"));
  rect(p, 0, 12, width, 13, color("#e4eef1"));
  [[12, 6], [50, 4]].forEach(([x, y]) => {
    ellipse(p, x, y, 6, 2, color("#f4f8f8"));
    ellipse(p, x + 3, y - 1, 3, 2, color("#f4f8f8"));
  });
  // 관중석
  rect(p, 0, 25, width, 10, color("#c7cdc8"));
  for (let y = 26; y < 34; y += 2) {
    for (let x = y % 4 === 0 ? 1 : 0; x < width; x += 3) plot(p, x, y, color(x % 6 === 0 ? "#b9a98f" : "#aeb6ae"));
  }
  rect(p, 0, 35, width, 1, color("#86a198"));
  // 조명탑
  [3, 55].forEach((x) => {
    rect(p, x + 2, 16, 1, 10, color("#a8afb0"));
    rect(p, x, 12, 5, 4, color("#c2c9ca"));
    rect(p, x + 1, 13, 3, 2, color("#eef2f0"));
  });
  // 잔디와 흙
  for (let y = 36; y < AVATAR_HEIGHT; y += 4) rect(p, 0, y, width, 4, color((y / 4) % 2 < 1 ? "#b4c7a4" : "#aabf99"));
  ellipse(p, 32, 64, 37, 10, color("#cfae88"));
  ellipse(p, 32, 65, 32, 7, color("#d6b893"));
  if (isBatter) rect(p, 29, 61, 6, 2, color("#f4f1e8"));
  else rect(p, 28, 61, 9, 1, color("#f4f1e8"));
}

// 공이 날아가는 궤적. 작은 잔상만 남긴다
function drawBallFlight(p: Pixels, [x0, y0]: Point, flight: number): void {
  const x = x0 + flight * 70;
  const y = y0 - flight * 4;
  for (let i = 3; i >= 1; i--) put(p, x - i * 4, y + i * 0.2, BALL[1]);
  disc(p, x, y, 2.4, WHITE);
  put(p, x, y, SEAM);
}

function drawFigure(figure: Pixels, scratch: Pixels, spec: AvatarSpec, raw: Pose, ball = true): void {
  const { look, playerType, gear } = spec;
  const isBatter = playerType === "batter";
  const holdsTrophy = spec.holding === "trophy";
  const p = paletteOf(look);
  const width = BODIES[look.body].width;
  const board = createBoard(figure, scratch);
  // 픽셀 칸에 맞춰서 움직이는 동안 모양이 떨리지 않게 한다
  const snap = (value: number) => Math.round(value / UNIT) * UNIT;
  const at = ([x, y]: Point): Point => [snap(x + OFFSET_X), snap(y - TOP)];

  const headAt = at(raw.head);
  const chest = at(raw.chest);
  const hip = at(raw.hip);
  const nearHand = at(raw.nearHand);
  const farHand = at(raw.farHand);
  const nearShoulder: Point = [chest[0] + 10 + width, chest[1] - 2];
  const farShoulder: Point = [chest[0] - 10 - width, chest[1] - 2];

  const leadLeg = () => leg(board, p, hip, at(raw.leadKnee), at(raw.leadFoot), raw.leadDir, raw.leadTilt, width, isBatter);
  const backLeg = () => leg(board, p, hip, at(raw.backKnee), at(raw.backFoot), raw.backDir, raw.backTilt, width, isBatter);

  // 타자의 위쪽 손은 언제나 아래쪽 손 바로 위 배트 위에 있다
  const topHand = pointOnBat(nearHand, raw.batAngle, 9);

  // 공을 든 팔
  const farArm = () => {
    arm(board, p, farShoulder, at(raw.farElbow), farHand, width);
    skinHand(board, p, farHand);
    if (ball && raw.ballFlight === 0) ballSprite(board, farHand[0] + 3, farHand[1] - 6);
  };

  // 글러브 쪽 팔
  const gloveArm = () => {
    arm(board, p, nearShoulder, at(raw.nearElbow), nearHand, width);
    glove(board, GLOVES[(gear as PitcherGear).glove].ramp, p.jersey, nearHand);
  };

  // 타자의 두 팔과 주먹. 앞팔이 가슴을 가로질러 뒷손 아래를 잡는다
  const battingArms = () => {
    arm(board, p, farShoulder, at(raw.farElbow), topHand, width);
    arm(board, p, nearShoulder, at(raw.nearElbow), nearHand, width);
    fist(board, topHand, raw.batAngle);
    fist(board, nearHand, raw.batAngle);
  };

  ellipse(figure, hip[0], GROUND - TOP + 1, 30, 3, color("#8f7a60"));

  if (!raw.leadInFront) leadLeg();
  backLeg();
  if (raw.leadInFront && raw.leadFoot[1] >= GROUND) leadLeg();
  if (isBatter && !holdsTrophy) bat(board, nearHand, raw.batAngle, BATS[(gear as BatterGear).bat].ramp);
  if (!isBatter && !holdsTrophy && !raw.farInFront) farArm();
  // 트로피를 들 때 앞쪽 팔은 내린다
  if (holdsTrophy) {
    arm(board, p, nearShoulder, at(raw.nearElbow), nearHand, width);
    skinHand(board, p, nearHand);
  }
  torso(board, p, chest, hip, width);
  if (raw.leadInFront && raw.leadFoot[1] < GROUND) leadLeg();

  head(board, p, look, headAt[0], headAt[1], isBatter, spec.bareHead === true);
  collar(figure, p, headAt[0], headAt[1]);

  if (holdsTrophy) {
    // 뒤쪽 팔을 머리 옆 위로 뻗어 트로피를 든다(그림에서는 등번호 반대편인 오른쪽). 트로피를 먼저 그리고 손을 얹는다
    arm(board, p, farShoulder, at(raw.farElbow), farHand, width);
    trophy(board, farHand);
    skinHand(board, p, farHand);
    return;
  }

  if (isBatter) {
    battingArms();
  } else {
    if (raw.farInFront) farArm();
    gloveArm();
  }

  if (ball && raw.ballFlight > 0) drawBallFlight(figure, [farHand[0] + 4, farHand[1] - 4], raw.ballFlight);
}

// 등번호. 64픽셀에서는 가슴에 넣으면 팔과 글러브에 가려서 그림 왼쪽 위에 카드 번호처럼 쓴다.
// 뒤집히면 안 돼서 선수를 올린 뒤에 그린다
function drawNumber(p: Pixels, { look }: AvatarSpec): void {
  digits(p, 2, 2, String(look.number).padStart(2, "0"), color(UNIFORMS[look.uniform].trim[0]));
}

export type DrawOptions = { background: boolean; number?: boolean; ball?: boolean };

export function createAvatarBuffers() {
  return {
    frame: createPixels(AVATAR_WIDTH, AVATAR_HEIGHT, UNIT),
    figure: createPixels(AVATAR_WIDTH, AVATAR_HEIGHT, UNIT),
    scratch: createPixels(AVATAR_WIDTH, AVATAR_HEIGHT, UNIT),
  };
}

export type AvatarBuffers = ReturnType<typeof createAvatarBuffers>;

export function drawAvatar(buffers: AvatarBuffers, spec: AvatarSpec, pose: Pose, { background, number = true, ball = true }: DrawOptions): Pixels {
  const { frame, figure, scratch } = buffers;
  frame.data.fill(0);
  figure.data.fill(0);
  if (background) drawField(frame, spec.playerType === "batter");

  drawFigure(figure, scratch, spec, pose, ball);
  overlay(frame, figure, spec.left);
  // 트로피를 든 축하 그림에는 카드 번호를 넣지 않는다 (트로피 자리와 겹친다)
  if (!spec.holding && number) drawNumber(frame, spec);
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

// 입단식·진로 인물 전체를 선수 그림과 같은 격자·외곽선·명암으로 그린다.
export function drawCeremonyActor(look: Look, time: number, handshake: boolean): Pixels {
  const figure = createPixels(96, 96, UNIT), scratch = createPixels(96, 96, UNIT);
  const board = createBoard(figure, scratch), palette = paletteOf(look);
  const suit = colors(["#182a47", "#23395d", "#344d70"]);
  const shirt = colors(["#d9d7cf", "#f4f1e8", "#ffffff"]);
  const shoes = colors(["#17151b", "#26232c", "#454049"]);
  // 얼굴과 옷의 접점을 한 격자에서 맞춘다. 얼굴 중심 27px, 턱 34px, 칼라 35px.
  const x = 48, faceX = 47, faceY = 27, collarY = 35;
  const at = (px: number, py: number): Point => [px * UNIT, py * UNIT];
  const shape = (q: Pixels, points: readonly Point[], c: number) => poly(q, points.map(([px, py]) => at(px, py)), c);
  const reach = handshake ? Math.max(0, Math.min(1, (time - .55) / .4)) : .18 + Math.sin(time * Math.PI) * .08;
  const bob = time > 1 && time < 1.8 ? Math.round(Math.sin((time - 1) * Math.PI * 5) * 1.5) : 0;
  const hand: Point = [x + 12 + (handshake ? 12 : 24) * reach, 62 - (handshake ? 12 : 10) * reach + bob];

  const elbow: Point = handshake ? [x + 12 - 2 * reach, 56 - 3 * reach + bob * .35] : [x + 14, 56];

  for (const offset of [-6, 6]) {
    board.part(suit, (q, c) => capsule(q, at(x + offset, 62), at(x + offset, 82), 3 * UNIT, c));
    board.part(shoes, (q, c) => shape(q, [[x + offset - 4, 82], [x + offset + 4, 82], [x + offset + 5, 85], [x + offset - 4, 85]], c), 1, 1);
  }
  board.part(suit, (q, c) => {
    capsule(q, at(x - 9, 40), at(x - 13, 61), 2.5 * UNIT, c);
  });
  board.part(palette.skin, (q, c) => rect(q, (x - 15) * UNIT, 61 * UNIT, 4 * UNIT, 5 * UNIT, c), 1, 1);
  // 넉넉한 소매를 몸통 뒤에 먼저 그려 어깨·팔꿈치의 검은 접합선이 재킷에 가려지게 한다.
  board.part(suit, (q, c) => {
    capsule(q, at(x + 8, 40), at(...elbow), 3.25 * UNIT, c, 3 * UNIT);
    capsule(q, at(...elbow), at(hand[0] - 3, hand[1]), 3 * UNIT, c, 2.5 * UNIT);
  });
  board.part(suit, (q, c) => shape(q, [[x - 5, collarY], [x + 5, collarY], [x + 10, 39], [x + 10, 63], [x - 10, 63], [x - 10, 39]], c));
  shape(figure, [[x - 4, collarY], [x + 4, collarY], [x + 3, 55], [x - 3, 55]], shirt[1]);
  line(figure, at(hand[0] - 3, hand[1] - 1), at(hand[0] - 3, hand[1] + 1), shirt[1]);
  board.part(palette.skin, (q, c) => shape(q, [[hand[0] - 2, hand[1] - 1], [hand[0], hand[1] - 2], [hand[0] + 2, hand[1] - 1], [hand[0] + 2, hand[1] + 1], [hand[0], hand[1] + 2], [hand[0] - 2, hand[1] + 1]], c), 1, 1);

  head(board, palette, look, faceX * UNIT, faceY * UNIT, false, true, { left: -7, right: 11, bottom: (collarY + 1 - faceY) * UNIT });
  // 목 위에 칼라를 겹쳐 피부가 셔츠 안으로 들어가게 한다. 머리는 잘라 붙이지 않는다.
  shape(figure, [[x - 4, collarY - 1], [x, collarY + 1], [x - 2, collarY + 5], [x - 5, collarY + 1]], shirt[2]);
  shape(figure, [[x + 4, collarY - 1], [x, collarY + 1], [x + 2, collarY + 5], [x + 5, collarY + 1]], shirt[1]);
  shape(figure, [[x, collarY + 2], [x + 1, collarY + 4], [x + 1, 52], [x, 54], [x - 1, 52], [x - 1, collarY + 4]], suit[0]);
  shape(figure, [[x - 5, collarY], [x - 8, 39], [x - 6, 42], [x - 7, 43], [x - 3, 49]], suit[2]);
  shape(figure, [[x + 5, collarY], [x + 8, 39], [x + 6, 42], [x + 7, 43], [x + 3, 49]], suit[0]);
  return figure;
}
