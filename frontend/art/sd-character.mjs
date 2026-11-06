// SD(머리가 큰) 픽셀 선수 그림. 목업과 같은 2~2.5등신으로, 부위별 레이어를 쌓아서 그린다.
// 색은 팔레트로 받아서 피부, 머리, 유니폼, 장비를 바꿀 수 있다. 오른쪽을 보는 자세가 기준이다.

import { capsule, color, createPixels, disc, ellipse, line, poly, put, rect, stamp } from "../src/lib/character/pixels.ts";

export const WIDTH = 104;
export const HEIGHT = 152;

const ramp = (...list) => list.map(color);

export const DEFAULT_PALETTE = {
  ink: color("#1a1310"),
  skin: ramp("#dd9a68", "#f8cda6", "#ffe6cc"),
  skinLine: color("#b8683e"),
  hair: ramp("#24140d", "#472a1b", "#83563a"),
  eye: ramp("#0e3236", "#1d6468", "#3f9ca0"),
  cap: ramp("#10474b", "#1b6a6e", "#37898e"),
  capMark: color("#f8ecd2"),
  jersey: ramp("#d3b98e", "#f1e0bf", "#fdf6e6"),
  fold: color("#b89a6c"),
  trim: ramp("#0e3b3e", "#175659", "#2b7675"),
  shoe: ramp("#111116", "#2d2d35", "#55555f"),
  stripe: color("#e9e6dc"),
  leather: ramp("#6e3f18", "#ad7134", "#e0af72"),
  lace: color("#4a2a10"),
  bat: ramp("#b57a42", "#e0b078", "#f7d9ae"),
  gloveHand: ramp("#b3b5bc", "#e6e7ea", "#ffffff"),
  ball: ramp("#c9c5ba", "#f4f1e8", "#ffffff"),
  seam: color("#c8323a"),
};

function darker(c, k) {
  const r = (c & 0xff) * k;
  const g = ((c >> 8) & 0xff) * k;
  const b = ((c >> 16) & 0xff) * k;
  return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
}

// 그린 모양을 왼쪽 위가 밝고 오른쪽 아래가 어둡게 칠한다. 그늘과 빛의 두께를 준다.
// 맨 가장자리는 한 단계 더 어둡게 해서 둥근 느낌을 낸다
function cel(q, c, shadow, light) {
  const { width, height, data } = q;
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height && data[y * width + x] !== 0;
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

function createBoard() {
  const figure = createPixels(WIDTH, HEIGHT);
  const scratch = createPixels(WIDTH, HEIGHT);
  return {
    figure,
    // 한 부위를 그리고 명암을 넣은 뒤 외곽선을 둘러 올린다
    part(palette, c, draw, { shadow = 3, light = 2 } = {}) {
      scratch.data.fill(0);
      draw(scratch, c[1]);
      cel(scratch, c, shadow, light);
      stamp(figure, scratch, palette.ink);
    },
    // 명암 없이 그대로 얹는다
    raw(palette, draw) {
      scratch.data.fill(0);
      draw(scratch);
      stamp(figure, scratch, palette.ink);
    },
  };
}

// 목업의 H처럼 세리프가 있는 글자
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

function mark(p, x, y, c, ink) {
  H_MARK.forEach((row, j) => {
    [...row].forEach((cell, i) => {
      if (cell !== "X") return;
      put(p, x + i, y + j + 1, ink);
    });
  });
  H_MARK.forEach((row, j) => {
    [...row].forEach((cell, i) => {
      if (cell === "X") put(p, x + i, y + j, c);
    });
  });
}

// 눈 그림. K 외곽선, W 흰자, D 짙은 눈동자, T 눈동자, G 작은 빛.
// 위 눈꺼풀은 굵고 곧게, 아래는 선 없이 끝낸다. 동그랗게 부풀리지 않고 세로로 긴 눈으로 그린다
const EYES = {
  // 차분한 눈
  calm: {
    near: [
      "KKKKKKKKKK",
      "KKKKKKKKKK",
      ".WWWKKKK..",
      ".WWWKGKK..",
      ".WWWKKKK..",
      ".WWWKKKK..",
      ".WWWDDDD..",
      ".WWTTTTT..",
      "..WTTTT...",
    ],
    far: [
      "KKKKKKK",
      "KKKKKKK",
      ".KKKKW.",
      ".KGKKW.",
      ".KKKKW.",
      ".KKKKW.",
      ".DDDDW.",
      ".TTTTW.",
      "..TT...",
    ],
  },
  // 매서운 눈: 눈꺼풀이 코 쪽으로 내려온다
  sharp: {
    near: [
      "KKKK......",
      "KKKKKKK...",
      ".WKKKKKKKK",
      ".WWWKKKKKK",
      ".WWWKGKK..",
      ".WWWKKKK..",
      ".WWWDDDD..",
      ".WWTTTTT..",
      "..WTTTT...",
    ],
    far: [
      "....KKK",
      "..KKKKK",
      "KKKKKK.",
      "KKKKKW.",
      ".KGKKW.",
      ".KKKKW.",
      ".DDDDW.",
      ".TTTTW.",
      "..TT...",
    ],
  },
};

function eyeSprite(p, rows, x, y, palette) {
  const { ink, eye, ball } = palette;
  const tones = { K: ink, W: ball[2], D: eye[0], T: eye[1], G: ball[0] };
  rows.forEach((row, j) => {
    [...row].forEach((cell, i) => {
      if (tones[cell]) put(p, x + i, y + j, tones[cell]);
    });
  });
}

// 머리. (x, y)는 얼굴 가운데다. 투수와 타자가 같은 머리를 쓴다
function head(board, palette, x, y, { helmet, eyes }) {
  const { skin, hair, cap, ink, skinLine } = palette;
  const brim = y - 12;

  // 뒷머리
  board.part(palette, hair, (q, c) => {
    poly(q, [[x - 25, brim], [x - 8, brim], [x - 10, y + 9], [x - 15, y + 12], [x - 20, y + 9], [x - 25, y + 3], [x - 26, y - 3]], c);
  }, { shadow: 2, light: 1 });

  // 얼굴과 목. 한 덩어리로 그려서 사이에 선이 생기지 않는다. 턱은 시선 쪽으로 좁아진다
  board.raw(palette, (q) => {
    poly(q, [[x - 19, brim], [x + 21, brim], [x + 21, y + 8], [x + 17, y + 12], [x + 12, y + 15], [x + 4, y + 15], [x - 5, y + 11], [x - 12, y + 7], [x - 17, y + 3], [x - 19, y]], skin[1]);
    poly(q, [[x - 4, y + 10], [x + 10, y + 13], [x + 10, y + 21], [x - 4, y + 21]], skin[1]);
  });
  const f = board.figure;
  // 턱 아래 그늘: 선 대신 어두운 살색으로 턱선을 보여 준다
  poly(f, [[x - 4, y + 11], [x + 4, y + 15], [x + 10, y + 15], [x + 10, y + 18], [x - 4, y + 15]], skin[0]);
  rect(f, x + 20, brim + 2, 1, 18, skin[0]);
  board.part(palette, skin, (q, c) => ellipse(q, x - 15, y + 3, 4.5, 6, c), { shadow: 2, light: 1 });
  rect(f, x - 16, y + 1, 2, 5, skinLine);
  rect(f, x - 15, y + 6, 1, 1, skinLine);

  // 눈
  const eyeRows = EYES[eyes];
  eyeSprite(f, eyeRows.near, x - 2, y - 2, palette);
  eyeSprite(f, eyeRows.far, x + 13, y - 2, palette);

  // 코와 입: 작고 단순하게
  rect(f, x + 13, y + 7, 1, 2, skinLine);
  rect(f, x + 6, y + 11, 6, 1, color("#c9784f"));
  rect(f, x + 7, y + 12, 4, 1, color("#d8926a"));

  // 앞머리: 모자 아래로 삐죽삐죽 내려오고 사이로 이마가 보인다
  board.part(palette, hair, (q, c) => {
    poly(q, [
      [x - 24, brim - 2], [x + 25, brim - 2], [x + 24, y - 3], [x + 23, y + 3], [x + 21, y - 3], [x + 18, y - 3], [x + 15, y - 8],
      [x + 11, y - 3], [x + 8, y - 7], [x + 4, y - 3], [x + 1, y - 8], [x - 3, y - 2], [x - 7, y - 7], [x - 11, y + 2], [x - 14, y - 6], [x - 20, y + 1],
    ], c);
  }, { shadow: 2, light: 1 });
  [
    [x - 19, brim + 3, x - 20, y - 2],
    [x - 14, brim + 3, x - 14, y - 7],
    [x - 8, brim + 3, x - 8, y - 9],
    [x + 2, brim + 3, x + 2, y - 9],
    [x + 9, brim + 3, x + 8, y - 9],
    [x + 16, brim + 3, x + 15, y - 9],
  ].forEach(([a, b, c, d]) => line(f, [a, b], [c, d], hair[2]));

  if (helmet) {
    board.part(palette, cap, (q, c) => {
      ellipse(q, x - 2, brim - 3, 26, 22, c);
      for (let row = 2; row < 60; row++) rect(q, 0, brim + row, 104, 1, 0);
      // 귀를 덮는 둥근 귀마개
      ellipse(q, x - 18, y + 1, 11, 12, c);
    }, { shadow: 4, light: 2 });
    ellipse(f, x - 18, y + 1, 3.5, 4.5, ink);
    ellipse(f, x - 19, y, 2, 2.5, darker(ink, 1.6));
    line(f, [x - 18, brim - 15], [x - 6, brim - 21], cap[2]);
    line(f, [x - 19, brim - 13], [x - 15, brim - 15], cap[2]);
  } else {
    board.part(palette, cap, (q, c) => {
      ellipse(q, x, brim - 3, 24, 21, c);
      for (let row = 2; row < 60; row++) rect(q, 0, brim + row, 104, 1, 0);
    }, { shadow: 4, light: 2 });
    line(f, [x - 9, brim - 22], [x - 14, brim + 1], cap[0]);
    line(f, [x - 8, brim - 22], [x - 13, brim + 1], cap[2]);
    line(f, [x + 10, brim - 21], [x + 13, brim - 6], cap[0]);
    rect(f, x - 3, brim - 24, 6, 1, cap[2]);
    rect(f, x - 23, brim, 24, 1, cap[0]);
    [[x - 18, brim - 15, x - 12, brim - 20], [x - 4, brim - 21, x + 2, brim - 22]].forEach(([a, b, c, d]) => line(f, [a, b], [c, d], cap[2]));
  }

  // 챙
  board.part(palette, cap, (q, c) => {
    poly(q, [[x + 2, brim + 1], [x + 14, brim - 4], [x + 26, brim - 3], [x + 33, brim + 1], [x + 33, brim + 4], [x + 20, brim + 3], [x + 6, brim + 5]], c);
  }, { shadow: 2, light: 1 });
  line(f, [x + 6, brim + 5], [x + 32, brim + 4], cap[0]);
  mark(f, x + 4, brim - 18, palette.capMark, cap[0]);
}

// 옷깃. 목 아래를 V자로 덮어서 목이 옷 안으로 들어가게 한다. (x, y)는 얼굴 가운데다
function collar(f, palette, x, y) {
  const { trim, jersey, ink } = palette;
  poly(f, [[x - 6, y + 18], [x + 12, y + 18], [x + 4, y + 26]], trim[1]);
  line(f, [x - 6, y + 17], [x + 3, y + 25], jersey[2]);
  line(f, [x + 12, y + 17], [x + 4, y + 25], jersey[0]);
  line(f, [x - 7, y + 17], [x + 3, y + 26], ink);
  line(f, [x + 13, y + 17], [x + 4, y + 26], ink);
}

// 신발. (x, y)는 밑창 가운데다. dir은 앞코 방향이다 (-1 왼쪽, 1 오른쪽)
function shoe(board, palette, x, y, dir) {
  const { shoe: tones, stripe, ink } = palette;
  const at = (dx, dy) => [x + dx * dir, y + dy];
  board.part(palette, tones, (q, c) => poly(q, [at(14, -1), at(-13, -1), at(-13, -11), at(-3, -14), at(5, -10), at(13, -7)], c), { shadow: 2, light: 1 });
  const f = board.figure;
  // 흰 줄, 밑창, 징
  capsule(f, at(-7, -11), at(-4, -6), 0.9, stripe);
  capsule(f, at(-2, -10), at(1, -5), 0.9, stripe);
  rect(f, x - 13, y - 2, 27, 1, tones[2]);
  [-9, -1, 8].forEach((dx) => {
    const [cx, cy] = at(dx, 0);
    rect(f, cx - 2, cy, 4, 1, ink);
  });
}

// 글러브. (x, y)는 손바닥 가운데다. 손가락이 위쪽을 향한다
function glove(board, palette, x, y) {
  const { leather, lace, jersey } = palette;
  board.part(palette, leather, (q, c) => {
    ellipse(q, x, y + 2, 12, 10, c);
    [[-9, -6], [-3, -9], [3, -9], [9, -6]].forEach(([dx, dy]) => capsule(q, [x + dx, y + dy], [x + dx * 0.8, y + 2], 3.4, c));
    capsule(q, [x + 11, y + 3], [x + 14, y - 3], 3, c);
  }, { shadow: 3, light: 2 });
  const f = board.figure;
  // 손가락 사이의 홈
  [-6, 0, 6].forEach((dx) => line(f, [x + dx, y - 10], [x + dx * 0.8, y + 1], lace));
  // 손바닥 주머니와 비스듬한 결
  ellipse(f, x, y + 3, 7.5, 6, leather[0]);
  ellipse(f, x - 1, y + 2, 6, 4.5, leather[1]);
  for (let i = -6; i <= 6; i += 3) line(f, [x + i - 2, y + 7], [x + i + 2, y - 2], leather[0]);
  // 가장자리 끈
  for (let dx = -9; dx <= 9; dx += 3) put(f, x + dx, y + 10 - Math.abs(dx) * 0.3, jersey[1]);
}

// 타격 장갑. (x, y)는 손 가운데다
function battingGlove(board, palette, x, y) {
  const { gloveHand, ink, trim } = palette;
  board.part(palette, gloveHand, (q, c) => {
    ellipse(q, x, y, 9, 7, c);
    [-6, -2, 2, 6].forEach((dx) => capsule(q, [x + dx, y - 5], [x + dx, y], 1.8, c));
  }, { shadow: 2, light: 1 });
  const f = board.figure;
  [-4, 0, 4].forEach((dx) => line(f, [x + dx, y - 6], [x + dx, y - 1], ink));
  line(f, [x - 7, y + 1], [x + 6, y + 1], gloveHand[0]);
  rect(f, x + 3, y + 4, 5, 2, trim[1]);
}

export function drawPitcher(palette = DEFAULT_PALETTE, eyes = "calm") {
  const board = createBoard();
  const { jersey, trim, skin, ball, fold, ink } = palette;
  const f = board.figure;

  // 디딤 다리
  board.part(palette, trim, (q, c) => rect(q, 42, 113, 15, 14, c));
  rect(f, 44, 122, 11, 1, trim[2]);
  shoe(board, palette, 45, 138, -1);
  board.part(palette, jersey, (q, c) => poly(q, [[44, 96], [63, 96], [61, 108], [57, 116], [42, 116], [41, 105]], c));
  line(f, [46, 103], [53, 108], fold);
  line(f, [44, 111], [50, 113], fold);
  line(f, [55, 100], [59, 106], fold);

  // 든 다리의 발
  board.part(palette, trim, (q, c) => rect(q, 30, 97, 12, 8, c));
  shoe(board, palette, 29, 112, -1);

  // 몸통
  board.part(palette, jersey, (q, c) => poly(q, [[50, 63], [71, 61], [78, 71], [78, 92], [70, 97], [47, 92]], c), { shadow: 3, light: 2 });
  poly(f, [[50, 64], [72, 62], [74, 68], [52, 71]], jersey[0]);
  line(f, [62, 71], [66, 92], trim[1]);
  [75, 81, 87].forEach((yy) => put(f, 65, yy, trim[0]));

  // 든 다리의 허벅지
  board.part(palette, jersey, (q, c) => poly(q, [[72, 84], [75, 92], [68, 100], [42, 103], [29, 100], [28, 91], [38, 82], [60, 80]], c));
  line(f, [66, 86], [50, 90], fold);
  line(f, [58, 95], [40, 97], fold);
  line(f, [46, 85], [34, 91], fold);
  line(f, [66, 92], [60, 95], fold);
  line(f, [31, 94], [35, 99], fold);

  // 공을 든 팔
  board.part(palette, trim, (q, c) => poly(q, [[35, 66], [47, 70], [42, 82], [29, 80], [24, 68]], c));
  line(f, [28, 72], [38, 76], trim[0]);
  board.part(palette, skin, (q, c) => disc(q, 25, 60, 7, c), { shadow: 2, light: 1 });
  [[20, 62], [22, 64], [25, 65]].forEach(([x, y]) => put(f, x, y, palette.skinLine));
  board.part(palette, ball, (q, c) => disc(q, 28, 54, 6.5, c), { shadow: 2, light: 1 });
  [[24, 52], [24, 54], [25, 56], [27, 58], [29, 59]].forEach(([x, y]) => put(f, x, y, palette.seam));

  head(board, palette, 57, 46, { helmet: false, eyes });
  collar(f, palette, 57, 46);

  glove(board, palette, 40, 71);

  // 글러브를 받치는 팔: 어깨 소매, 긴팔 언더셔츠, 손
  board.part(palette, jersey, (q, c) => poly(q, [[62, 67], [76, 68], [79, 80], [73, 88], [62, 84]], c));
  line(f, [62, 84], [73, 88], trim[1]);
  line(f, [74, 72], [74, 82], fold);
  board.part(palette, trim, (q, c) => poly(q, [[50, 73], [65, 72], [68, 84], [54, 86]], c));
  line(f, [56, 75], [62, 75], trim[2]);
  board.part(palette, skin, (q, c) => ellipse(q, 49, 76, 5, 6, c), { shadow: 2, light: 1 });
  [[46, 73], [46, 76], [46, 79]].forEach(([x, y]) => put(f, x, y, ink));
  return f;
}

export function drawBatter(palette = DEFAULT_PALETTE, eyes = "calm") {
  const board = createBoard();
  const { jersey, trim, skin, bat, fold, ink } = palette;
  const f = board.figure;

  // 양말과 신발
  board.part(palette, trim, (q, c) => poly(q, [[27, 116], [41, 118], [36, 134], [24, 134]], c));
  board.part(palette, trim, (q, c) => poly(q, [[69, 116], [83, 116], [87, 134], [74, 134]], c));
  rect(f, 26, 128, 10, 4, palette.stripe);
  rect(f, 76, 128, 10, 4, palette.stripe);
  shoe(board, palette, 27, 144, -1);
  shoe(board, palette, 82, 144, 1);

  // 바지: 다리를 따로 그려서 가랑이와 무릎이 보이게 한다
  board.part(palette, jersey, (q, c) => poly(q, [[60, 92], [75, 92], [84, 118], [68, 120], [58, 104]], c));
  board.part(palette, jersey, (q, c) => poly(q, [[44, 92], [62, 94], [58, 104], [42, 120], [27, 118]], c));
  line(f, [52, 99], [40, 110], fold);
  line(f, [46, 104], [36, 112], fold);
  line(f, [68, 99], [76, 111], fold);
  line(f, [29, 115], [40, 117], fold);
  line(f, [70, 116], [81, 115], fold);
  line(f, [59, 95], [58, 103], fold);

  // 몸통과 허리띠
  board.part(palette, jersey, (q, c) => poly(q, [[44, 68], [72, 66], [74, 94], [44, 94]], c), { shadow: 3, light: 2 });
  poly(f, [[46, 68], [71, 67], [71, 71], [48, 73]], jersey[0]);
  rect(f, 44, 91, 31, 4, trim[1]);
  rect(f, 44, 91, 31, 1, trim[2]);
  rect(f, 50, 91, 4, 4, ink);
  rect(f, 62, 91, 4, 4, ink);
  line(f, [58, 68], [57, 90], trim[1]);
  line(f, [60, 68], [59, 90], fold);
  [74, 80, 86].forEach((yy) => put(f, 56, yy, trim[0]));
  line(f, [47, 76], [52, 88], fold);
  line(f, [69, 74], [65, 86], fold);

  // 배트
  board.part(palette, bat, (q, c) => {
    poly(q, [[12, 78], [16, 80], [31, 52], [55, 12], [56, 5], [51, 2], [45, 5], [26, 50]], c);
    disc(q, 13, 80, 3, c);
  }, { shadow: 2, light: 2 });
  line(f, [34, 41], [50, 12], bat[0]);

  head(board, palette, 60, 56, { helmet: true, eyes });
  collar(f, palette, 60, 56);

  // 팔과 장갑
  board.part(palette, trim, (q, c) => poly(q, [[24, 66], [36, 62], [46, 66], [50, 74], [36, 84], [26, 78]], c));
  line(f, [30, 70], [40, 74], trim[0]);
  board.part(palette, trim, (q, c) => poly(q, [[36, 76], [54, 74], [54, 86], [38, 86]], c));
  line(f, [42, 78], [50, 77], trim[2]);
  board.part(palette, skin, (q, c) => ellipse(q, 33, 78, 5, 5, c), { shadow: 2, light: 1 });
  battingGlove(board, palette, 22, 58);
  battingGlove(board, palette, 17, 70);
  return f;
}
