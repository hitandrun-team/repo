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

export const CONFETTI: EffectSheet = {
  id: "confetti",
  source: "ui/confetti",
  src: "/fx/confetti.png",
  frameWidth: 200,
  frameHeight: 140,
  frames: 30,
  columns: 6,
  fps: 15,
};

export const EFFECT_SHEETS = [HIT_SPARK, CONFETTI];
