// 효과 데이터를 화면에 보여 줄 문장으로 바꾼다. 예: "컨택 +2 · 피로도 +8"

import { ATTRIBUTE_LABELS, STATUS_LABELS } from "@/content/labels";
import { focusAttribute, type Attribute, type Effect, type Player, type StatusKey } from "@/engine";
import { formatSalary } from "./stats";

function signed(amount: number): string {
  return amount > 0 ? `+${amount}` : `${amount}`;
}

function attributeText(attribute: Attribute, amount: number): string {
  return `${ATTRIBUTE_LABELS[attribute]} ${signed(amount)}`;
}

export function describeEffect(effect: Effect, player: Player): string {
  const parts = Object.entries(effect.attributes ?? {}).map(([attribute, amount]) =>
    attributeText(attribute as Attribute, amount),
  );
  if (effect.focus) parts.push(attributeText(focusAttribute(player), effect.focus));
  if (effect.potential) parts.push(`최대 OVR ${signed(effect.potential)}`);
  for (const [key, amount] of Object.entries(effect.status ?? {})) {
    parts.push(`${STATUS_LABELS[key as StatusKey]} ${signed(amount)}`);
  }
  if (effect.season?.condition) parts.push(`시즌 내내 컨디션 ${signed(effect.season.condition)}`);
  if (effect.season?.morale) parts.push(`시즌 내내 사기 ${signed(effect.season.morale)}`);
  if (effect.season?.recovery) parts.push(`경기당 피로 회복 ${signed(effect.season.recovery)}`);
  if (effect.money) parts.push(`자금 ${effect.money > 0 ? "+" : "-"}${formatSalary(Math.abs(effect.money))}`);
  if (effect.trainings) parts.push(`훈련 ${signed(effect.trainings)}회`);
  return parts.join(" · ");
}
