import { ATTRIBUTE_LABELS } from "@/content/labels";
import { attributeKeys, trainingOutlook, type Action, type Attribute, type GameState, type TrainingTarget } from "@/engine";

// 능력치별로 몇 번 훈련할지 고른 내용. 확인을 누르기 전까지는 화면에만 있다
export type TrainingPlan = Partial<Record<Attribute, { normal: number; special: number }>>;
export type PlanKey = "normal" | "special";

export function plannedCount(plan: TrainingPlan, key: PlanKey): number {
  return Object.values(plan).reduce((sum, row) => sum + row[key], 0);
}

export function changedPlan(plan: TrainingPlan, attribute: Attribute, key: PlanKey, change: number): TrainingPlan {
  const row = { normal: 0, special: 0, ...plan[attribute] };
  return { ...plan, [attribute]: { ...row, [key]: row[key] + change } };
}

export function planActions(plan: TrainingPlan): Action[] {
  return Object.entries(plan).flatMap(([attribute, row]): Action[] => [
    ...Array.from({ length: row.normal }, (): Action => ({ type: "train", attribute: attribute as TrainingTarget })),
    ...Array.from({ length: row.special }, (): Action => ({ type: "special_training", attribute: attribute as TrainingTarget })),
  ]);
}

// 고른 능력치 가운데 훈련해도 잘 오르지 않는 것을 알려 준다
export function planWarnings(game: GameState, plan: TrainingPlan): string[] {
  const { player, age } = game;
  return attributeKeys(player).flatMap((attribute) => {
    const row = plan[attribute];
    if (!row || row.normal + row.special === 0) return [];
    const outlook = trainingOutlook(player, attribute, age);
    if (outlook === "normal") return [];
    const reason = outlook === "blocked" ? "최대 OVR에 닿아서 더 오르지 않아요" : "성장 한계에 가까워 훈련해도 잘 오르지 않아요";
    return [`${ATTRIBUTE_LABELS[attribute]}: ${reason}`];
  });
}
