import { POSTSEASON_STAGE_LABELS } from "@/content/labels";
import { postseasonResult, type SeasonRecord } from "@/engine";

// 포스트시즌을 어디까지 갔는지. 대진이 없는 옛 시즌은 진출 여부만 안다
export function postseasonLabel(season: SeasonRecord): string {
  const { champion, lastStage } = postseasonResult(season);
  if (champion) return "우승";
  if (!lastStage) return "가을야구 진출";
  return lastStage === "final" ? "준우승" : `${POSTSEASON_STAGE_LABELS[lastStage]} 탈락`;
}
