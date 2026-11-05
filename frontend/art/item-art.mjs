// 아이템 그림. pixelfx(https://github.com/patch-gg/pixelfx) 방식대로 그림 파일 없이 코드로 그린다.
// 그림 하나는 32×32 픽셀이고, 밝은 쪽은 왼쪽 위다. 등급이 오르면 재질 색이 바뀌고 최고급은 반짝인다.

export const SIZE = 32;

export function createArt({ core, Layer }) {
  const { hex, WHITE, INK } = core;
  const ramp = (...list) => list.map(hex);

  // 어두운 색부터 밝은 색까지 5단계
  const WOOD = ramp("#4a2a14", "#7a4a24", "#a8713a", "#d09a5a", "#f0c888");
  const LEATHER = ramp("#3f1f12", "#6d3517", "#9a5224", "#c47a3a", "#e6a860");
  const STEEL = ramp("#2c3444", "#4e5b72", "#8090a8", "#b6c4d6", "#eaf1f8");
  const GOLD = ramp("#5c3a08", "#94641a", "#cf9a2b", "#f4cd54", "#fff1a6");
  const RED = ramp("#4a1018", "#8a1f2a", "#c8323a", "#ee6258", "#ffa994");
  const BLUE = ramp("#14224a", "#23408a", "#3468c8", "#5a98ee", "#a8d0ff");
  const TEAL = ramp("#123a3a", "#1f6560", "#2e8f86", "#58c0b0", "#a8ecd8");
  const GREEN = ramp("#14381e", "#1f6a34", "#33a04e", "#68d070", "#b8f0a0");
  const PURPLE = ramp("#2a1450", "#4a268a", "#7240c0", "#a070e8", "#d4b4ff");
  const PAPER = ramp("#7a8090", "#a8b0bc", "#d0d6de", "#eef2f6", "#ffffff");
  const DARK = ramp("#14141c", "#262632", "#3c3c4c", "#5a5a6e", "#8a8aa0");
  const ORANGE = ramp("#5a2208", "#9a4210", "#d86a1c", "#f49a38", "#ffd080");

  // 왼쪽 위가 밝은 원
  function ball(q, cx, cy, r, C) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy > r * r) continue;
        const lit = (-dx - dy) / (r * 1.41);
        q.px(x, y, C[lit > 0.5 ? 4 : lit > 0.05 ? 3 : lit > -0.4 ? 2 : 1]);
      }
    }
  }

  // 위와 왼쪽이 밝고 오른쪽과 아래가 어두운 상자
  function box(q, x, y, w, h, C) {
    q.rect(x, y, w, h, C[2]);
    q.rect(x, y, w, 1, C[4]);
    q.rect(x, y + 1, 1, h - 1, C[3]);
    q.rect(x + w - 1, y + 1, 1, h - 1, C[1]);
    q.rect(x + 1, y + h - 1, w - 1, 1, C[1]);
  }

  // 두께가 있는 막대
  function bar(q, x0, y0, x1, y1, width, C) {
    q.beam(x0, y0, x1, y1, width, C[2]);
    q.line(x0 - 0.5, y0 - 1, x1 - 0.5, y1 - 1, C[3]);
  }

  // 야구공의 실밥
  function seams(q, cx, cy, r) {
    for (let a = -0.9; a <= 0.9; a += 0.3) {
      const y = cy + Math.sin(a) * r * 0.8;
      const bend = Math.cos(a) * r * 0.42;
      q.px(cx - r * 0.95 + bend, y, RED[2]);
      q.px(cx + r * 0.95 - bend, y, RED[2]);
    }
  }

  function baseball(q, cx, cy, r) {
    ball(q, cx, cy, r, PAPER);
    seams(q, cx, cy, r);
  }

  const MOTIFS = {
    custom_bat(q, M) {
      q.poly([[4, 25], [7, 28], [16, 20], [28, 8], [28, 4], [24, 3], [19, 6], [12, 15]], M[2]);
      q.line(7, 24, 25, 5, M[4]);
      q.line(9, 25, 27, 8, M[1]);
      q.rect(3, 26, 4, 3, M[1]);
      for (let i = 0; i < 4; i++) q.line(7 + i * 2, 23 - i * 2, 9 + i * 2, 25 - i * 2, DARK[2]);
    },
    batting_glove(q, M) {
      [[9, 7, 14], [13, 4, 17], [17, 5, 16], [21, 8, 13]].forEach(([x, y, h]) => box(q, x, y, 3, h, M));
      box(q, 9, 15, 15, 9, M);
      q.poly([[9, 16], [4, 12], [3, 14], [8, 22]], M[3]);
      box(q, 10, 24, 13, 4, TEAL);
      q.rect(12, 18, 9, 2, M[4]);
    },
    barbell(q, M) {
      q.rect(3, 15, 26, 2, STEEL[3]);
      q.rect(3, 17, 26, 1, STEEL[1]);
      box(q, 6, 7, 4, 18, M);
      box(q, 10, 10, 3, 12, M);
      box(q, 22, 7, 4, 18, M);
      box(q, 19, 10, 3, 12, M);
    },
    protein(q, M) {
      box(q, 8, 9, 16, 19, M);
      box(q, 7, 5, 18, 5, DARK);
      q.rect(8, 14, 16, 9, PAPER[3]);
      q.poly([[17, 15], [12, 19], [15, 19], [14, 22], [20, 18], [17, 18]], M[2]);
    },
    vision_goggles(q, M) {
      q.polyline([[3, 16], [6, 11], [26, 11], [29, 16]], DARK[3]);
      box(q, 4, 12, 11, 10, M);
      box(q, 17, 12, 11, 10, M);
      q.rect(14, 15, 4, 2, M[1]);
      q.rect(6, 14, 7, 6, BLUE[3]);
      q.rect(19, 14, 7, 6, BLUE[3]);
      q.rect(7, 15, 3, 1, WHITE);
      q.rect(20, 15, 3, 1, WHITE);
    },
    zone_pad(q, M) {
      box(q, 6, 3, 20, 26, M);
      q.rect(8, 5, 16, 22, DARK[1]);
      q.rect(11, 8, 10, 15, GREEN[1]);
      for (let i = 0; i < 4; i++) {
        q.line(11, 8 + i * 5, 20, 8 + i * 5, GREEN[3]);
        q.line(11 + i * 3, 8, 11 + i * 3, 23, GREEN[3]);
      }
      ball(q, 17, 14, 2, PAPER);
    },
    light_spikes(q, M) {
      q.poly([[3, 12], [3, 23], [28, 23], [28, 19], [20, 16], [14, 9], [6, 9]], M[2]);
      q.line(4, 13, 6, 10, M[4]);
      q.line(6, 10, 14, 10, M[4]);
      q.poly([[14, 13], [18, 17], [8, 20], [6, 16]], PAPER[3]);
      for (let i = 0; i < 3; i++) q.line(13 + i * 2, 11 + i * 2, 17 + i * 2, 11 + i * 2, PAPER[4]);
      q.rect(3, 22, 26, 2, DARK[1]);
      [5, 11, 18, 24].forEach((x) => q.rect(x, 24, 2, 3, DARK[3]));
    },
    stopwatch(q, M) {
      box(q, 14, 2, 4, 4, M);
      q.rect(23, 7, 3, 3, M[1]);
      ball(q, 16, 18, 12, M);
      ball(q, 16, 18, 9, PAPER);
      q.line(16, 18, 16, 11, RED[2]);
      q.line(16, 18, 20, 20, DARK[1]);
      q.rect(15, 17, 2, 2, DARK[1]);
    },
    custom_glove(q, M) {
      [[7, 6, 3], [12, 3, 3], [17, 3, 3], [22, 6, 3]].forEach(([x, y, w]) => box(q, x, y, w + 1, 15, M));
      ball(q, 15, 19, 10, M);
      q.poly([[6, 20], [2, 14], [4, 12], [10, 17]], M[3]);
      box(q, 10, 26, 11, 3, M);
      q.line(11, 17, 20, 17, M[1]);
      q.line(9, 12, 9, 18, M[0]);
      q.line(14, 9, 14, 17, M[0]);
      q.line(19, 9, 19, 17, M[0]);
    },
    fungo_balls(q, M) {
      baseball(q, 11, 11, 5);
      baseball(q, 21, 11, 5);
      baseball(q, 16, 8, 5);
      q.poly([[6, 14], [26, 14], [24, 29], [8, 29]], M[2]);
      q.rect(5, 13, 22, 3, M[3]);
      q.rect(5, 13, 22, 1, M[4]);
      for (let x = 11; x <= 21; x += 5) q.line(x, 17, x, 28, M[1]);
    },
    radar_gun(q, M) {
      box(q, 3, 7, 22, 10, M);
      box(q, 25, 8, 4, 8, DARK);
      q.rect(27, 10, 2, 4, BLUE[3]);
      q.rect(6, 9, 11, 6, DARK[1]);
      q.rect(7, 10, 2, 4, GREEN[3]);
      q.rect(10, 10, 2, 4, GREEN[3]);
      q.rect(13, 10, 2, 4, GREEN[3]);
      q.poly([[8, 17], [15, 17], [13, 28], [6, 28]], DARK[2]);
      q.line(8, 18, 7, 27, DARK[4]);
    },
    weighted_ball(q, M) {
      ball(q, 16, 16, 12, M);
      seams(q, 16, 16, 12);
      box(q, 12, 13, 8, 6, PAPER);
      q.rect(14, 15, 4, 2, DARK[2]);
    },
    target_net(q, M) {
      box(q, 4, 4, 24, 24, M);
      q.rect(7, 7, 18, 18, DARK[1]);
      for (let i = 1; i < 3; i++) {
        q.rect(7 + i * 6, 7, 1, 18, PAPER[1]);
        q.rect(7, 7 + i * 6, 18, 1, PAPER[1]);
      }
      ball(q, 16, 16, 5, RED);
      ball(q, 16, 16, 2, PAPER);
    },
    tubing_band(q, M) {
      for (let a = Math.PI; a <= Math.PI * 2; a += 0.05) {
        const x = 16 + Math.cos(a) * 11;
        const y = 22 + Math.sin(a) * 16;
        q.rect(x - 1, y - 1, 3, 3, M[2]);
        q.px(x - 1, y - 1, M[4]);
      }
      box(q, 2, 21, 6, 8, DARK);
      box(q, 24, 21, 6, 8, DARK);
    },
    spin_ball(q, M) {
      baseball(q, 16, 16, 9);
      for (let a = -0.6; a < 1.4; a += 0.04) q.px(16 + Math.cos(a) * 13, 16 + Math.sin(a) * 13, M[3]);
      for (let a = 2.5; a < 4.5; a += 0.04) q.px(16 + Math.cos(a) * 13, 16 + Math.sin(a) * 13, M[3]);
      q.poly([[29, 19], [24, 21], [29, 24]], M[3]);
      q.poly([[3, 13], [8, 11], [3, 8]], M[3]);
    },
    hand_gripper(q, M) {
      bar(q, 15, 8, 7, 27, 4, M);
      bar(q, 17, 8, 25, 27, 4, M);
      ball(q, 16, 7, 5, STEEL);
      q.rect(15, 6, 3, 3, DARK[2]);
    },
    grip_ball(q, M) {
      for (let i = 0; i < 12; i++) q.px(4 + i, 26 - (i * i) / 12, M[3]);
      baseball(q, 18, 13, 10);
      // 실밥에 걸친 두 손가락
      [14, 19].forEach((x) => {
        q.rect(x, 7, 4, 11, M[0]);
        q.rect(x + 1, 8, 2, 9, M[3]);
        q.rect(x + 1, 8, 2, 1, M[4]);
      });
    },
    pitch_notebook(q, M) {
      box(q, 6, 4, 20, 24, M);
      q.rect(6, 4, 3, 24, M[1]);
      q.rect(26, 6, 1, 21, PAPER[3]);
      baseball(q, 17, 13, 4);
      q.rect(12, 20, 10, 1, M[4]);
      q.rect(12, 23, 7, 1, M[4]);
      q.rect(22, 2, 3, 6, RED[2]);
    },
    scouting_tablet(q, M) {
      box(q, 3, 7, 26, 18, M);
      q.rect(5, 9, 22, 14, DARK[1]);
      [[7, 5], [11, 8], [15, 4], [19, 10], [23, 7]].forEach(([x, h]) => q.rect(x, 21 - h, 3, h, TEAL[3]));
      q.rect(6, 21, 20, 1, PAPER[1]);
    },
    video_monitor(q, M) {
      box(q, 3, 4, 26, 18, M);
      q.rect(5, 6, 22, 14, DARK[1]);
      q.poly([[13, 9], [13, 18], [21, 13]], PAPER[4]);
      box(q, 13, 22, 6, 3, M);
      box(q, 9, 25, 14, 3, M);
    },
    foam_roller(q, M) {
      box(q, 5, 10, 23, 13, M);
      for (let x = 8; x < 26; x += 4) q.rect(x, 11, 1, 11, M[1]);
      q.ellipse(6, 16, 3, 7, M[3]);
      q.ellipse(6, 16, 1, 3, DARK[2]);
    },
    knee_brace(q, M) {
      // 무릎을 감싸는 슬리브. 가운데가 불룩하고 위아래를 끈으로 조인다
      q.poly([[10, 3], [22, 3], [25, 16], [22, 29], [10, 29], [7, 16]], M[2]);
      q.line(9, 5, 8, 16, M[4]);
      q.line(8, 16, 10, 27, M[3]);
      q.line(23, 5, 24, 16, M[1]);
      q.line(24, 16, 22, 27, M[1]);
      ball(q, 16, 16, 5, DARK);
      ball(q, 16, 16, 3, M);
      q.rect(9, 6, 14, 2, DARK[2]);
      q.rect(9, 24, 14, 2, DARK[2]);
    },
    vitamin_pack(q) {
      box(q, 9, 10, 14, 18, ORANGE);
      box(q, 10, 4, 12, 6, PAPER);
      q.rect(9, 15, 14, 8, PAPER[3]);
      q.rect(12, 18, 8, 2, RED[2]);
      q.rect(15, 16, 2, 6, RED[2]);
    },
    meal_plan(q) {
      box(q, 3, 8, 26, 18, DARK);
      q.rect(5, 10, 11, 14, PAPER[3]);
      q.rect(17, 10, 10, 6, GREEN[3]);
      q.rect(17, 17, 10, 7, ORANGE[3]);
      q.rect(7, 12, 2, 2, PAPER[1]);
      q.rect(11, 16, 2, 2, PAPER[1]);
      ball(q, 21, 13, 2, RED);
    },
    personal_nutritionist(q) {
      ball(q, 12, 18, 8, RED);
      ball(q, 20, 18, 8, RED);
      q.rect(15, 5, 2, 7, WOOD[1]);
      q.poly([[17, 8], [25, 3], [26, 9], [20, 11]], GREEN[3]);
      q.line(9, 14, 11, 12, RED[4]);
    },
    sports_massage(q) {
      box(q, 4, 9, 24, 16, TEAL);
      ball(q, 22, 17, 8, PAPER);
      for (let a = 0; a < 10; a += 0.2) q.px(22 + Math.cos(a) * a * 0.6, 17 + Math.sin(a) * a * 0.6, TEAL[1]);
      q.rect(6, 13, 9, 1, TEAL[4]);
    },
    ice_bath(q) {
      q.poly([[3, 12], [29, 12], [26, 26], [6, 26]], PAPER[3]);
      q.rect(5, 13, 22, 5, BLUE[3]);
      q.rect(2, 11, 28, 2, PAPER[4]);
      box(q, 8, 8, 6, 6, BLUE);
      box(q, 17, 7, 6, 6, BLUE);
      q.rect(7, 26, 3, 3, DARK[3]);
      q.rect(22, 26, 3, 3, DARK[3]);
    },
    personal_therapist(q) {
      q.ring?.(16, 8, 6, 2, DARK[3]);
      box(q, 4, 10, 24, 18, PAPER);
      q.rect(14, 13, 4, 12, RED[2]);
      q.rect(10, 17, 12, 4, RED[2]);
    },
    personal_trainer(q) {
      ball(q, 13, 18, 9, STEEL);
      box(q, 13, 9, 15, 6, STEEL);
      ball(q, 13, 18, 3, DARK);
      q.rect(24, 15, 4, 2, DARK[2]);
      for (let a = 2.6; a < 5; a += 0.08) q.px(9 + Math.cos(a) * 6, 8 + Math.sin(a) * 6, RED[3]);
    },
    mental_coaching(q) {
      box(q, 4, 5, 24, 18, PAPER);
      q.poly([[9, 23], [9, 29], [15, 23]], PAPER[2]);
      ball(q, 13, 12, 3.5, RED);
      ball(q, 19, 12, 3.5, RED);
      q.poly([[10, 14], [22, 14], [16, 20]], RED[2]);
    },
    designer_suit(q) {
      q.poly([[10, 4], [22, 4], [28, 9], [27, 28], [5, 28], [4, 9]], DARK[2]);
      q.poly([[12, 4], [20, 4], [16, 16]], PAPER[3]);
      q.poly([[15, 8], [17, 8], [18, 16], [16, 20], [14, 16]], RED[2]);
      q.line(10, 4, 16, 22, DARK[4]);
      q.line(22, 4, 16, 22, DARK[4]);
      q.rect(21, 12, 3, 1, PAPER[3]);
      q.rect(16, 22, 1, 6, DARK[0]);
    },
    luxury_watch(q) {
      box(q, 11, 2, 10, 8, LEATHER);
      box(q, 11, 22, 10, 8, LEATHER);
      ball(q, 16, 16, 9, GOLD);
      ball(q, 16, 16, 6.5, DARK);
      q.line(16, 16, 16, 11, GOLD[4]);
      q.line(16, 16, 19, 18, GOLD[4]);
      q.rect(25, 15, 2, 2, GOLD[3]);
    },
    sports_car(q) {
      // 낮고 긴 차체에 뒤쪽 날개
      q.rect(1, 14, 6, 1, RED[1]);
      q.rect(3, 15, 1, 3, RED[1]);
      q.poly([[1, 22], [2, 18], [9, 17], [13, 13], [20, 13], [25, 16], [31, 18], [31, 23], [1, 23]], RED[2]);
      q.line(9, 17, 13, 13, RED[4]);
      q.line(13, 13, 20, 13, RED[4]);
      q.line(25, 16, 30, 18, RED[4]);
      q.poly([[12, 17], [14, 14], [19, 14], [23, 17]], BLUE[4]);
      q.rect(2, 21, 29, 2, RED[1]);
      q.rect(29, 19, 2, 1, ORANGE[4]);
      ball(q, 8, 23, 3.5, DARK);
      ball(q, 25, 23, 3.5, DARK);
      ball(q, 8, 23, 1.4, GOLD);
      ball(q, 25, 23, 1.4, GOLD);
    },
    yacht(q) {
      q.rect(15, 2, 2, 19, WOOD[2]);
      q.poly([[17, 3], [17, 19], [29, 19]], PAPER[3]);
      q.poly([[14, 6], [14, 19], [5, 19]], PAPER[4]);
      q.poly([[2, 21], [30, 21], [25, 27], [6, 27]], PAPER[4]);
      q.rect(4, 24, 24, 1, BLUE[2]);
      q.rect(0, 28, 32, 2, BLUE[3]);
      for (let x = 2; x < 30; x += 7) q.rect(x, 28, 3, 1, BLUE[4]);
    },
    private_villa(q) {
      q.poly([[1, 15], [16, 4], [31, 15]], RED[2]);
      q.line(1, 15, 16, 4, RED[4]);
      box(q, 4, 15, 24, 13, PAPER);
      box(q, 13, 19, 6, 9, WOOD);
      box(q, 6, 18, 5, 5, BLUE);
      box(q, 21, 18, 5, 5, BLUE);
      q.rect(0, 28, 32, 3, TEAL[3]);
      q.rect(2, 29, 6, 1, TEAL[4]);
    },
  };

  // 등급별 재질. 기본은 그 물건의 평소 색이고, 고급은 은빛, 최고급은 금빛이다
  const MATERIALS = {
    custom_bat: WOOD,
    batting_glove: LEATHER,
    barbell: DARK,
    protein: BLUE,
    vision_goggles: DARK,
    zone_pad: DARK,
    light_spikes: RED,
    stopwatch: DARK,
    custom_glove: LEATHER,
    fungo_balls: BLUE,
    radar_gun: BLUE,
    weighted_ball: GREEN,
    target_net: TEAL,
    tubing_band: GREEN,
    spin_ball: BLUE,
    hand_gripper: RED,
    grip_ball: ORANGE,
    pitch_notebook: PURPLE,
    scouting_tablet: DARK,
    video_monitor: DARK,
    foam_roller: PURPLE,
    knee_brace: TEAL,
  };

  const GRADE_MATERIALS = { advanced: STEEL, elite: GOLD };
  const layer = new Layer(SIZE, SIZE);

  function sparkle(q, x, y, arm) {
    for (let d = 1; d <= arm; d++) {
      q.px(x + d, y, GOLD[4]);
      q.px(x - d, y, GOLD[4]);
      q.px(x, y + d, GOLD[4]);
      q.px(x, y - d, GOLD[4]);
    }
    q.px(x, y, WHITE);
  }

  // item.code는 "custom_bat_elite"처럼 종류와 등급을 잇거나, 그 자체로 종류다
  function parse(code) {
    const match = code.match(/^(.+)_(basic|advanced|elite)$/);
    return match ? { family: match[1], grade: match[2] } : { family: code, grade: "basic" };
  }

  // 아이템 하나를 그려서 frame에 올린다. 가격이 높으면 반짝임을 더한다
  function draw(frame, x, y, code, price) {
    const { family, grade } = parse(code);
    const motif = MOTIFS[family];
    if (!motif) throw new Error(`그림이 없는 아이템입니다: ${code}`);

    const q = layer.begin(0, 0);
    motif(q, GRADE_MATERIALS[grade] ?? MATERIALS[family]);
    layer.outline(INK);

    const painter = core.painterFor(frame);
    painter.place(x, y);
    layer.draw(painter);
    if (price >= 15000) {
      sparkle(painter, 26, 5, 2);
      sparkle(painter, 5, 25, 1);
    }
    if (price >= 50000) sparkle(painter, 27, 24, 1);
  }

  return { draw };
}
