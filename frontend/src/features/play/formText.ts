// 상태가 경기력에 더하는 값을 화면 글자로 바꾼다 (FE.md 💬G26). 상승은 ▲, 하락은 ▼와 함께 보여 준다

import type { StatusEffects } from "@/engine";

export type FormTone = "up" | "down" | "flat";

export function formTone(value: number): FormTone {
  const rounded = Math.round(value * 10) / 10;
  if (rounded > 0) return "up";
  return rounded < 0 ? "down" : "flat";
}

// +1.4, −0.8, 0
export function formNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (rounded === 0) return "0";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded).toFixed(1)}`;
}

// ▲ +1.4, ▼ −0.8, 보정 없음은 빈 글자
export function formMark(value: number): string {
  const tone = formTone(value);
  if (tone === "flat") return "";
  return `${tone === "up" ? "▲" : "▼"} ${formNumber(value)}`;
}

// 지금 경기력을 가장 크게 끌어내리거나 올리는 상태 한 가지를 말로
export function formReason(effects: StatusEffects): string {
  const parts: [string, number][] = [
    ["컨디션", effects.condition],
    ["사기", effects.morale],
    ["체력", effects.stamina],
    ["피로", effects.fatigue],
  ];
  const [name, value] = parts.reduce((best, part) => (Math.abs(part[1]) > Math.abs(best[1]) ? part : best));
  if (Math.abs(value) < 0.5) return "평소와 비슷해요";
  if (name === "피로") return "피로가 쌓여서 몸이 무거워요";
  return value > 0 ? `${name}${name === "사기" ? "가" : "이"} 좋아요` : `${name}${name === "사기" ? "가" : "이"} 떨어졌어요`;
}
