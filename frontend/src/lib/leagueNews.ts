// 홈 화면의 "오늘의 리그" 소식. 게임 세계의 다른 선수(가상 인물)들 이야기로, 실제 이용자 기록이 아니다.
// 날짜로 시드를 정해서 하루 동안은 같은 소식이 나오고, 다음 날 바뀐다. 게임 결과에는 영향이 없다

import { AWARDS } from "@/content/awards";
import { TOURNAMENTS } from "@/content/highSchool";
import { JAPAN_TEAMS, PRO_TEAMS, SCHOOLS, TAIWAN_TEAMS, USA_TEAMS } from "@/content/teams";
import { createRng, intBetween, pick, seedToState, weightedPick, type Rng } from "@/engine/rng/rng";

export type LeagueNews =
  | { kind: "transfer"; player: string; age: number; from: string; to: string }
  | { kind: "award"; player: string; team: string; award: string }
  | { kind: "milestone"; player: string; team: string; text: string }
  | { kind: "draft"; player: string; school: string; team: string; overall: number }
  | { kind: "tournament"; school: string; tournament: string }
  | { kind: "retire"; player: string; team: string; seasons: number };

export const LEAGUE_NEWS_LABELS: Record<LeagueNews["kind"], string> = {
  transfer: "이적",
  award: "수상",
  milestone: "대기록",
  draft: "드래프트",
  tournament: "고교",
  retire: "은퇴",
};

const SURNAMES = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황", "안", "송", "류", "홍"];
const GIVEN = ["민", "준", "서", "도", "현", "우", "지", "호", "성", "진", "태", "윤", "재", "원", "하", "승", "규", "영", "찬", "혁", "건", "율", "온", "결"];

const KOREA = PRO_TEAMS.map((team) => team.code);
const ABROAD = [...TAIWAN_TEAMS, ...JAPAN_TEAMS, ...USA_TEAMS].map((team) => team.code);
const ALL_TEAMS = [...KOREA, ...ABROAD];
// 1군 정규시즌 타이틀만 (신인왕, 골든글러브 같은 것도 포함)
const TITLES = AWARDS.filter((award) => award.level === "first_team" && !award.scope).map((award) => award.code);

const MILESTONES = ["통산 300홈런", "통산 2000안타", "통산 150승", "통산 300세이브", "통산 2000탈삼진", "통산 400도루", "시즌 50홈런", "4할 타율 도전"];

function playerName(rng: Rng): string {
  return `${pick(rng, SURNAMES)}${pick(rng, GIVEN)}${pick(rng, GIVEN)}`;
}

function other(rng: Rng, list: string[], not: string): string {
  const rest = list.filter((code) => code !== not);
  return pick(rng, rest);
}

function oneNews(rng: Rng): LeagueNews {
  const kind = weightedPick(rng, { transfer: 5, award: 3, milestone: 2, draft: 2, tournament: 1, retire: 2 });
  switch (kind) {
    case "transfer": {
      const from = pick(rng, ALL_TEAMS);
      // 해외에서는 대부분 국내로, 국내에서는 가끔 해외로 간다
      const to = KOREA.includes(from) ? other(rng, intBetween(rng, 0, 3) === 0 ? ABROAD : KOREA, from) : pick(rng, KOREA);
      return { kind, player: playerName(rng), age: intBetween(rng, 22, 36), from, to };
    }
    case "award":
      return { kind, player: playerName(rng), team: pick(rng, KOREA), award: pick(rng, TITLES) };
    case "milestone":
      return { kind, player: playerName(rng), team: pick(rng, ALL_TEAMS), text: pick(rng, MILESTONES) };
    case "draft":
      return { kind, player: playerName(rng), school: pick(rng, SCHOOLS).code, team: pick(rng, KOREA), overall: intBetween(rng, 1, 10) };
    case "tournament":
      return { kind, school: pick(rng, SCHOOLS).code, tournament: pick(rng, TOURNAMENTS).code };
    case "retire":
      return { kind, player: playerName(rng), team: pick(rng, ALL_TEAMS), seasons: intBetween(rng, 12, 22) };
  }
}

// 그날의 소식 count개. dateKey는 "2026-11-09" 같은 날짜
export function leagueNews(dateKey: string, count = 8): LeagueNews[] {
  const rng = createRng(seedToState(`league-news:${dateKey}`));
  return Array.from({ length: count }, () => oneNews(rng));
}

// 이 기기의 오늘 날짜 (YYYY-MM-DD)
export function todayKey(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
