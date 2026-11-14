// 은퇴 후 에필로그 (FE.md 💬G39). 실제 커리어 기록(facts)과 은퇴 뒤의 가상 이야기(lines)를 나눠 만든다.
// 문장은 저장하지 않는다. 시드·진로 코드·문장 풀이 같으면 언제 다시 열어도 같은 문장이 나온다

import { findAward } from "@/content/awards";
import { findPostCareer, type EpilogueCondition, type PostCareerContent } from "@/content/postCareer";
import { findTeam, leagueOf } from "@/content/teams";
import { postCareerEligible, type GameState } from "@/engine";
import { createRng, pick, seedToState } from "@/engine/rng/rng";

export type Epilogue = { path: PostCareerContent; facts: string[]; lines: string[] };

function conditions(game: GameState): Set<EpilogueCondition> {
  const { history } = game;
  const awards = history.flatMap((season) => season.awards);
  const teams = new Set(history.map((season) => season.teamCode));
  const found = new Set<EpilogueCondition>([game.player.playerType]);
  if (history.some((season) => season.champion)) found.add("champion");
  if (awards.some((code) => code.startsWith("mvp_"))) found.add("mvp");
  if (awards.includes("stolen_base_king")) found.add("stolen_base_king");
  if (awards.includes("home_run_king")) found.add("home_run_king");
  if (history.some((season) => leagueOf(season.teamCode) !== "KBO")) found.add("abroad");
  if (teams.size >= 3) found.add("many_teams");
  if (teams.size === 1) found.add("one_team");
  return found;
}

// 실제 커리어 기록. 에필로그와 달리 사실이다
export function careerFacts(game: GameState): string[] {
  const { history } = game;
  if (history.length === 0) return [];
  const teams = [...new Set(history.map((season) => findTeam(season.teamCode)?.name ?? season.teamCode))];
  const champions = history.filter((season) => season.champion).length;
  const awards = history.flatMap((season) => season.awards).map((code) => findAward(code)?.name ?? code);
  const facts = [`${history[0].year}–${history[history.length - 1].year}년, ${history.length}시즌`, `뛴 구단: ${teams.join(", ")}`];
  if (champions > 0) facts.push(`우승 ${champions}회`);
  if (awards.length > 0) facts.push(`수상 ${awards.length}회 (${[...new Set(awards)].slice(0, 3).join(", ")})`);
  return facts;
}

// 조건이 맞는 문장 하나(있으면)와 일반 문장 하나를 뽑는다
export function epilogue(game: GameState, code = game.postCareer): Epilogue | null {
  if (!postCareerEligible(game)) return null;
  const path = code ? findPostCareer(code) : undefined;
  if (!path) return null;
  const met = conditions(game);
  const rng = createRng(seedToState(`${game.seed}:epilogue:${path.code}`));
  const fill = (text: string) =>
    text
      .replaceAll("{name}", game.player.name)
      .replaceAll("{team}", findTeam(game.teamCode)?.name ?? "")
      .replaceAll("{firstTeam}", findTeam(game.history[0]?.teamCode ?? game.teamCode)?.name ?? "");
  const special = path.lines.filter((line) => line.when && met.has(line.when));
  const general = path.lines.filter((line) => !line.when);
  const lines = [...(special.length > 0 ? [pick(rng, special)] : []), pick(rng, general)].map((line) => fill(line.text));
  return { path, facts: careerFacts(game), lines };
}
