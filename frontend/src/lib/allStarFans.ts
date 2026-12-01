import type { AllStarEventId } from "@/content/tuning";
import type { GameState } from "@/engine";
import { createRng, pick, seedToState } from "@/engine/rng/rng";

// 브레이크 이벤트별 팬 댓글. {name}은 선수 이름으로 채운다. 결과 화면 삽화 한 줄 아래에서 화제를 이어 준다.
const EVENT_REACTIONS: Record<AllStarEventId, string[]> = {
  mvp: ["{name} 올스타 MVP라니 ㄷㄷ 오늘 완전 주인공이네", "MVP 트로피 드는 거 보고 소름 돋음. 우리 선수 자랑스럽다"],
  hr_king: ["홈런레이스까지 먹네 ㅋㅋ 비거리 실화냐", "{name} 금관 쓴 거 봐라 ㅋㅋ 홈런왕 인정"],
  hr_last: ["홈런레이스 꼴찌는 좀 웃기긴 했다 ㅋㅋ 다음엔 설욕하자", "0개라니 ㅋㅋ 그래도 나와 준 게 어디냐"],
  speedgun: ["12km/h 달팽이 드립 ㅋㅋㅋ 이게 더 화제됨", "스피드건 보고 빵 터졌다. 느림의 미학이네"],
  monkey: ["원숭이 분장 OOK OOK ㅋㅋㅋ 바나나까지 완벽", "분장 각 잡고 왔네 ㅋㅋ 이런 거 너무 좋아"],
  princess: ["공주님 등장에 벚꽃잎까지 ㅋㅋ 귀여워서 봐준다", "티아라 어울리는 거 실화냐 ㅋㅋ"],
  worst: ["마술 터져서 그을린 거 ㅋㅋㅋ 근데 영상 역주행 ㄷㄷ", "망했는데 조회수 터지는 거 봐라 ㅋㅋ"],
  cheer: ["메가폰 잡고 GO GO 하는 거 ㅋㅋ 떼창 유발", "응원단장 빙의했네 ㅋㅋ 관중 다 따라 하잖아"],
  mascot_dance: ["마스코트랑 댄스 배틀 ㅋㅋㅋ 이게 올스타지", "춤선 봐라 ㅋㅋ 마스코트 이겼다"],
  statue: ["동상 챌린지 하는데 비둘기 앉은 거 ㅋㅋㅋ", "LEGEND 받침대 각 잡았는데 비둘기한테 양보 ㅋㅋ"],
  bat_flip_bonk: ["배트 플립 멋있다가 머리 맞는 거 ㅋㅋㅋ BONK", "던진 배트에 본인이 맞네 ㅋㅋ 별이 빙빙 돈다"],
  karaoke: ["등장곡 열창 ㅋㅋ 관중석 불빛 떼창 미쳤다", "{name} 노래 생각보다 잘하는데? ㅋㅋ"],
  slide_fail: ["세리머니 슬라이딩 베이스 한참 지나침 ㅋㅋㅋ 물보라까지", "SAFE냐곤데 ㅋㅋ 그냥 미끄럼틀 탄 거 아니냐"],
  bench_nap: ["벤치에서 자다가 중계 잡힘 ㅋㅋㅋ Zzz", "낮잠 생중계 ㅋㅋ 푹 쉬긴 했겠다"],
};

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
  const reactions = [
    { author: pick(rng, ["직관러27", "외야석주민", "퇴근하고야구"]), text: pick(rng, performance) },
    { author: pick(rng, ["기록지수집가", "오늘도풀카운트", "전광판체크"]), text: pick(rng, approach) },
    { author: pick(rng, ["유니폼못참지", "후반기가자", "야구가일상"]), text: pick(rng, invitation) },
  ];
  // 브레이크 이벤트가 있으면 가장 화제가 된 반응을 맨 위에 올린다. (기존 세 줄 뒤에 난수를 소비해 순서를 유지한다)
  if (record.event) {
    const text = pick(rng, EVENT_REACTIONS[record.event.id]).replace("{name}", name);
    reactions.unshift({ author: pick(rng, ["짤수집가", "중계보는중", "오늘도본방"]), text });
  }
  return reactions;
}
