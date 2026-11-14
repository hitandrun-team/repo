import { levelLabel } from "@/content/labels";
import { LEAGUE_LABELS, leagueOf, schoolLeague } from "@/content/teams";
import type { GameState } from "@/engine";

export function transferIntro(game: GameState, hasRenewal: boolean): { title: string; description: string } {
  const offers = game.transferOffers;
  if (offers.some((offer) => offer.trade)) return {
    title: "트레이드 협의",
    description: "트레이드 요청에 같은 리그의 구단이 응답했어요. 선택하면 남은 계약 기간과 연봉을 그대로 유지하고 다음 시즌부터 합류해요.",
  };
  // 외부 제안이 없으면 every()가 참이 되어 복귀 제안처럼 보이던 경우를 먼저 나눈다.
  if (offers.length === 0) return hasRenewal ? {
    title: "재계약 제안",
    description: "현재 구단이 재계약 조건을 제시했어요. 조건을 확인하고 다음 시즌 계약을 정해 주세요.",
  } : {
    title: "계약 안내",
    description: "현재 계약을 유지하고 다음 시즌을 준비할 수 있어요.",
  };
  const league = leagueOf(game.teamCode), home = schoolLeague(game.player.school);
  const playedAtHome = game.history.some((season) => leagueOf(season.teamCode) === home);
  const returning = league !== home && playedAtHome && offers.every((offer) => leagueOf(offer.teamCode) === home);
  if (returning) return {
    title: `FA ${LEAGUE_LABELS[home]} 복귀 제안`,
    description: `${LEAGUE_LABELS[home]} 구단이 입단을 제안했어요. 이전에 뛰었던 리그로 돌아갈 수 있어요.`,
  };
  const title = "FA·재계약 제안";
  if (offers.some((offer) => offer.callUp && leagueOf(offer.teamCode) === league)) return {
    title,
    description: `${levelLabel("futures", game.teamCode)}에서의 활약을 보고 다른 구단이 1군 자리를 약속했어요. 입단하면 다음 시즌을 1군에서 시작해요.`,
  };
  if (offers.some((offer) => offer.callUp && leagueOf(offer.teamCode) === "CPBL" && league !== "CPBL")) return {
    title,
    description: "대만 구단이 주전 기회를 제안했어요. 입단하면 첫 시즌을 1군에서 시작해요.",
  };
  return {
    title,
    description: offers.some((offer) => leagueOf(offer.teamCode) !== league)
      ? "다른 리그의 구단이 입단을 제안했어요. 리그와 계약 조건을 확인해 주세요."
      : "같은 리그의 다른 구단이 입단을 제안했어요. 계약 조건을 확인해 주세요.",
  };
}
