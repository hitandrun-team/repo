import type { GameState } from "@/engine";
import { createRng, pick, seedToState } from "@/engine/rng/rng";

export function allStarFanReactions(game: GameState): { author: string; text: string }[] {
  const record = game.season.allStar;
  if (!record || record.status !== "played") return [];
  const rng = createRng(seedToState(`${game.seed}:allstar-fans:${game.seasonNo}`));
  const name = `${game.player.name} 선수`;
  const b = record.batting, p = record.pitching;
  let performance: string[], approach: string[];
  if (b) {
    performance = b.hr > 0 ? [`${name}의 홈런, 올스타전에서 볼 줄은 몰랐어요.`, "홈런 장면은 오늘 오래 기억할 것 같아요."]
      : b.hits > 0 ? [`${name}의 안타에 응원석에서도 박수가 나왔어요.`, "올스타 무대에서도 안타를 보여줘서 반가웠어요."]
      : ["오늘 안타는 없었지만 다음 정규시즌 경기도 응원해요.", `${name}, 오늘 경험을 다음 경기에서 보여주세요.`];
    approach = b.bb > 0 ? ["볼넷으로 출루한 것도 좋은 공격이었어요.", "끝까지 공을 골라낸 타석이 눈에 들어왔어요."]
      : b.so > 0 ? ["삼진은 아쉬웠지만 좋은 선수들을 상대한 경험도 남겠죠.", "오늘 만난 투수들이 까다로웠나 봐요. 다음 경기를 기다릴게요."]
      : ["짧은 출전이라 더 보고 싶었어요.", "다음에는 정규시즌 경기장에서 다시 보고 싶어요."];
  } else if (p) {
    performance = p.runsAllowed === 0 && p.outs > 0 ? [`${name}의 무실점 투구가 든든했어요.`, "올스타전에서도 실점 없이 마운드를 지켜줬네요."]
      : p.runsAllowed > 0 ? ["실점은 아쉬웠지만 다음 등판에서 다시 응원할게요.", `${name}, 오늘의 아쉬움은 다음 경기에서 풀어주세요.`]
      : ["올스타 마운드에 오른 모습을 보니 반가웠어요.", `${name}의 다음 등판도 기다릴게요.`];
    approach = p.so > 0 ? ["삼진을 잡아내는 순간이 가장 기억에 남아요.", "좋은 타자들을 상대로 삼진을 만든 게 인상적이었어요."]
      : ["삼진이 없어도 마운드에서 던지는 모습을 보니 반가웠어요.", "정규시즌에서는 더 긴 투구도 보고 싶어요."];
  } else return [];
  const invitation = record.selection === "starter" ? ["선발 명단에서 이름을 보고 기대하고 있었어요.", "선발로 선정된 순간부터 오늘 출전을 기다렸어요."]
    : ["추천 선수로 합류해서 뛰는 모습을 보니 좋았어요.", "올스타 명단에서 보게 돼서 반가웠어요."];
  return [
    { author: "경기장에 온 팬", text: pick(rng, performance) },
    { author: "기록을 보는 팬", text: pick(rng, approach) },
    { author: "늘 응원하는 팬", text: pick(rng, invitation) },
  ];
}
