// pixelfx로 미리 뽑아 둔 효과 그림의 크기와 시간표. art/render-fx.mjs가 이 값대로 public/fx에 PNG를 만든다.

export type EffectSheet = {
  id: string;
  // pixelfx의 효과 이름
  source: string;
  src: string;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  columns: number;
  fps: number;
};

export const HIT_SPARK: EffectSheet = {
  id: "hit-spark",
  source: "impacts/hit-spark",
  src: "/fx/hit-spark.png",
  frameWidth: 136,
  frameHeight: 80,
  frames: 7,
  columns: 7,
  fps: 15,
};

// 메이저리그 MVP 축하 팝업의 불꽃놀이
export const FIREWORKS: EffectSheet = {
  id: "fireworks",
  source: "explosions/firework-burst",
  src: "/fx/fireworks.png",
  frameWidth: 240,
  frameHeight: 248,
  frames: 43,
  columns: 9,
  fps: 12,
};

export const EFFECT_SHEETS = [HIT_SPARK, FIREWORKS];
