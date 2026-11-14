import type { GameState } from "@/engine";
import { createRng, pick, seedToState } from "@/engine/rng/rng";

export function allStarFanReactions(game: GameState): { author: string; text: string }[] {
  const record = game.season.allStar;
  if (!record || record.status !== "played") return [];
  const rng = createRng(seedToState(`${game.seed}:allstar-fans:${game.seasonNo}`));
  const name = game.player.name;
  const b = record.batting, p = record.pitching;
  let performance: string[], approach: string[];
  if (b) {
    performance = b.hr > 0 ? [`${name} 올스타에서까지 홈런 치네 ㅋㅋ`, "오늘 홈런은 다시 봐야 됨. 올스타 온 보람 있다"]
      : b.hits > 0 ? [`${name} 안타 치니까 우리 팀 팬들 바로 일어남 ㅋㅋ`, "올스타에서도 안타 하나 챙기네. 이 맛에 응원하지"]
      : ["오늘 무안타는 좀 아쉽네. 후반기에 몰아서 치자", `${name} 안타 없는 건 아쉽지만 다음 경기 기다려 본다`];
    approach = b.bb > 0 ? ["볼넷 골라 나가는 거 봐라. 올스타에서도 눈야구 하네", "축제라고 아무 공이나 안 치네 ㅋㅋ 볼넷도 출루다"]
      : b.so > 0 ? ["삼진은 아깝다. 후반기엔 저 공 쳐 보자", "오늘 삼진은 아쉬운데 정규시즌에서 갚아 주면 됨"]
      : ["벌써 출전 끝임? 한 타석만 더 보고 싶은데", "짧게 보니까 더 감질나네. 후반기 언제 시작하냐"];
  } else if (p) {
    performance = p.runsAllowed === 0 && p.outs > 0 ? [`${name} 무실점 깔끔하다. 후반기에도 이렇게만 가자`, "올스타 타선 상대로 무실점 ㅋㅋ 든든하네"]
      : p.runsAllowed > 0 ? ["오늘 실점은 아쉽다. 정규시즌에선 잘 막자", `${name} 오늘 실점한 건 털고 후반기 준비하자`]
      : ["올스타 마운드에서 보니까 또 새롭네", `${name} 다음 등판도 일단 챙겨 본다`];
    approach = p.so > 0 ? ["삼진 잡는 장면은 다시 돌려 봐야겠다", "올스타 타자 상대로 삼진 잡는 건 좀 멋있네 ㅋㅋ"]
      : ["오늘 삼진은 없네. 다음 등판엔 하나 보여주자", "짧은 등판이라 감질나긴 하네. 정규시즌이 기다려짐"];
  } else return [];
  const invitation = record.selection === "starter" ? ["선발 명단에 이름 뜰 때부터 기다렸다. 우리 선수 올스타라니", "선발 올스타로 뛰는 거 보니까 괜히 뿌듯하네 ㅋㅋ"]
    : ["추천 선수로 와서 뛰는 것만으로도 반갑다", "추천 선수 명단 보고 반가웠는데 이렇게 보니까 더 좋네"];
  return [
    { author: pick(rng, ["직관러27", "외야석주민", "퇴근하고야구"]), text: pick(rng, performance) },
    { author: pick(rng, ["기록지수집가", "오늘도풀카운트", "전광판체크"]), text: pick(rng, approach) },
    { author: pick(rng, ["유니폼못참지", "후반기가자", "야구가일상"]), text: pick(rng, invitation) },
  ];
}
