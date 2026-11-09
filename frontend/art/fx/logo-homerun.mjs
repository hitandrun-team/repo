// 머리글 "히트앤런" 옆의 작은 홈런 효과. pixelfx의 효과 형식(meta + create)을 따르고, pixelfx 핵심 함수는
// 렌더 스크립트(art/render-fx.mjs)가 넘겨 준다. 맞는 순간의 섬광 → 실밥이 도는 공이 꼬리를 끌며 날아감 → 끝에서 반짝 → 쉼
// 색: 공은 흰색에 빨간 실밥과 짙은 테두리(밝은 머리글에서도 보이게), 섬광·꼬리·반짝임은 브론즈와 금색

export function makeEffect(core) {
  const { Particles, Lights, P, Rng, fit, WHITE, sparkle } = core;

  const meta = {
    name: "Logo home run",
    desc: "A bat-contact flash, then a spinning baseball arcing up and away with a short trail, a twinkle where it leaves, and a rest before it loops.",
    tags: ["baseball", "logo", "loop"],
    size: [64, 32],
    origin: [7, 25],
    duration: 2.2,
    loop: true,
    fps: 15,
    options: { palette: ["#3a2510", "#7a521f", "#b07a3a", "#d2a261", "#f4cd54", "#fff1a6", "#ffffff"], seed: 7 },
  };

  // 공 그림 두 장을 번갈아 그려서 도는 것처럼 보인다. o 테두리, w 흰색, g 그늘, r 실밥
  const BALL = [
    ["..ooo..", ".owwwo.", "owrwrwo", "orwwwro", "owrwrwo", ".owwgo.", "..ooo.."],
    ["..ooo..", ".owrwo.", "orwwwro", "owwwwwo", "orwwwro", ".owrgo.", "..ooo.."],
  ];
  const BALL_PAL = { o: "#4a3a2c", w: "#ffffff", g: "#d9d2c3", r: "#cf3a30" };

  // 날아가는 시간과 길 (지역 좌표, 위가 음수). 오른쪽 위로 솟았다가 살짝 꺾인다
  const FLY_START = 0.05;
  const FLY_END = 0.75;
  const FROM = [3, -4];
  const TO = [53, -14];
  // 거의 일정한 빠르기로 날아가다 끝에서 살짝 느려진다
  const ease = (u) => u * (1.2 - 0.2 * u);
  function ballAt(t) {
    const u = Math.min(1, Math.max(0, (t - FLY_START) / (FLY_END - FLY_START)));
    const e = ease(u);
    const x = FROM[0] + (TO[0] - FROM[0]) * e;
    // 포물선처럼 위로 더 솟는 부분
    const y = FROM[1] + (TO[1] - FROM[1]) * e - Math.sin(u * Math.PI) * 6;
    return [x, y, u];
  }

  function create(o) {
    const C = fit(o.palette, 7);
    const R = new Rng(o.seed);
    const sparks = new Particles({ rng: R, ground: () => 6, sparks: [C[6], C[5], C[4], C[3]] });
    const lights = new Lights();
    let t = 0;
    let started = false;
    let twinkled = false;

    function contact() {
      lights.add(0, 0, 14, C[4], 0.45, 0.16);
      // 맞은 방향(오른쪽 위)으로 튀는 불꽃 몇 개
      for (let i = 0; i < 6; i++) {
        const a = -0.45 + R.range(-0.6, 0.5);
        const v = R.range(60, 130);
        sparks.spawn(P.SPARK, 1, -1, Math.cos(a) * v, Math.sin(a) * v - 10, R.range(0.15, 0.3), WHITE, 1);
      }
    }

    return {
      update(dt) {
        t += dt;
        // 반복될 때마다 처음부터
        const local = t % meta.duration;
        if (local < dt) {
          started = false;
          twinkled = false;
        }
        if (!started && local >= 0) {
          started = true;
          contact();
        }
        if (!twinkled && local >= FLY_END) {
          twinkled = true;
          lights.add(TO[0], TO[1], 10, C[5], 0.4, 0.3);
        }
        sparks.update(dt);
        lights.update(dt);
      },
      draw(p, tt) {
        lights.draw(p);
        sparks.draw(p, "front");

        // 맞는 순간의 섬광: 짧은 십자와 흰 마름모
        if (tt < 0.12) {
          const k = 1 - tt / 0.12;
          const len = Math.round(3 + 5 * k);
          for (let d = 1; d <= len; d++) {
            const col = d < 3 ? WHITE : d < 5 ? C[5] : C[4];
            p.px(d, -d * 0.55, col);
            p.px(-d * 0.5, 0, d < 2 ? WHITE : C[4]);
            p.px(0, -d * 0.8, d < 3 ? C[5] : C[4]);
            p.px(0, d * 0.5, C[4]);
          }
          p.px(0, 0, WHITE);
          p.px(1, 0, WHITE);
          p.px(0, -1, WHITE);
          p.px(-1, 0, C[5]);
          p.px(0, 1, C[5]);
        }

        // 날아가는 공과 꼬리
        if (tt >= FLY_START && tt < FLY_END + 0.05) {
          const [x, y, u] = ballAt(tt);
          // 꼬리: 지나온 길을 이어진 줄로, 공에서 멀수록 옅고 어둡게
          const STEP = 0.03;
          for (let i = 1; i <= 4; i++) {
            if (tt - i * STEP < FLY_START) break;
            const [x0, y0] = ballAt(tt - (i - 1) * STEP);
            const [x1, y1] = ballAt(tt - i * STEP);
            const a = 1 - (i - 1) * 0.22;
            p.line(x0, y0, x1, y1, i === 1 ? C[5] : i === 2 ? C[4] : C[3], a);
            p.line(x0, y0 + 1, x1, y1 + 1, C[2], a * 0.7);
          }
          // 멀어질수록 조금 작아 보이게: 끝 무렵에는 깜빡이며 사라진다
          const fading = u > 0.92 && Math.floor(tt * 30) % 2 === 0;
          if (!fading) {
            const frame = BALL[Math.floor(tt * 14) % 2];
            p.sprite(frame, BALL_PAL, Math.round(x - 3), Math.round(y - 3));
          }
        }

        // 공이 사라진 자리에서 반짝
        if (tt >= FLY_END && tt < FLY_END + 0.4) {
          const k = 1 - (tt - FLY_END) / 0.4;
          // 팔은 브론즈, 끝은 금색: 밝은 머리글에서도 보이게
          sparkle(p, TO[0], TO[1], 2 + 3 * k, C[2], C[4], 0.5 * k);
        }
      },
    };
  }

  return { meta, create };
}
