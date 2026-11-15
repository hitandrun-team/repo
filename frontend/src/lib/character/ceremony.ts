import { color, createPixels, poly, rect, type Pixels } from "./pixels";

export const CEREMONY_DURATION_MS = 3200;

// 포토월의 빈 셀에 실제 계약 구단 엠블럼을 넣는다. 편집용 미리보기도 같은 좌표를 쓴다.
export const SIGNING_WALL_MARKS = Array.from({ length: 21 }, (_, index) => ({
  x: 23 + index % 7 * 18,
  y: 24 + Math.floor(index / 7) * 15,
}));

// 기념 촬영 때 0.5초 간격으로 터뜨리고 마지막 프레임에는 빛을 남기지 않는다.
export function drawCeremonyFlash(time: number): Pixels | null {
  const shots = [{ time: 1.9, x: 12, y: 43 }, { time: 2.4, x: 147, y: 38 }, { time: 2.9, x: 18, y: 25 }];
  const shot = shots.find((shot) => time >= shot.time && time < shot.time + .16);
  if (!shot) return null;
  const progress = (time - shot.time) / .16;
  // 12fps에서도 첫 프레임은 확실하게 번쩍인 뒤 빠르게 꺼지게 한다.
  const strength = progress < .25 ? 1 : (1 - progress) / .75;
  const pixels = createPixels(160, 96);
  const white = color("#ffffff");
  const translucent = (opacity: number) => ((Math.round(opacity * 255) << 24) | (white & 0xffffff)) >>> 0;
  rect(pixels, 0, 0, 160, 96, translucent(.25 * strength));
  const burst = (x: number, y: number, scale: number) => {
    const radius = Math.round((11 + 6 * progress) * scale);
    poly(pixels, [[x, y - radius], [x + 3, y - 3], [x + radius, y], [x + 3, y + 3], [x, y + radius], [x - 3, y + 3], [x - radius, y], [x - 3, y - 3]], translucent(.35 * strength));
    rect(pixels, x - radius, y - 1, radius * 2 + 1, 3, translucent(.9 * strength));
    rect(pixels, x - 1, y - radius, 3, radius * 2 + 1, translucent(.9 * strength));
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      rect(pixels, x + dx * 5 - 1, y + dy * 5 - 1, 3, 3, translucent(.7 * strength));
    }
    rect(pixels, x - 3, y - 3, 7, 7, translucent(strength));
  };
  burst(shot.x, shot.y, 1);
  burst(160 - shot.x, shot.y + 13, .65);
  return pixels;
}
