import { AWARD_RANK } from "@/content/awards";
import { awardRaces, mvpChecks, representativeAward, type AwardRace, type GameState, type SeasonRecord } from "@/engine";
import { formatRate, formatTwoDecimals } from "@/lib/stats";
import modal from "./modal.module.css";

function formatStat({ award, mine, rival }: AwardRace): [string, string] {
  const stat = award.race?.stat;
  if (stat === "avg" || stat === "ops") return [formatRate(mine), formatRate(rival)];
  if (stat === "era" || stat === "defense") return [formatTwoDecimals(mine), formatTwoDecimals(rival)];
  return [String(mine), String(rival)];
}

// 놓친 타이틀은 1위와의 차이로 어림한 순위를 보여 준다. 차이가 크면 순위권 밖이다
function resultOf(race: AwardRace): string {
  if (race.won) return "수상";
  if (race.rank === null) return "규정 미달";
  return race.rank > AWARD_RANK.limit ? "순위권 밖" : `${race.rank}위`;
}

type Props = { game: GameState; record: SeasonRecord };

// 이번 시즌 타이틀 경쟁. 내 기록과 그 시즌 1위 경쟁자의 기록을 나란히 보여 준다
export function TitleRaces({ game, record }: Props) {
  const races = awardRaces(record, game);
  const checks = mvpChecks(record, game);
  if (races.length === 0) return null;

  return (
    <>
      {record.level === "first_team" && <details className={modal.note}>
        <summary>{representativeAward(record, game).name} 조건과 이번 시즌 기록</summary>
        <p>아래 묶음 중 하나를 모두 채우면 받아요. 정규시즌 기록으로 판정해요.</p>
        <ul>{checks.map((group, index) => <li key={index}>{group.map((check) => {
          const labels: Record<string, string> = { ops: "OPS", avg: "타율", war: "WAR", pa: "타석", contender: "가을야구권", era: "평균자책점", wins: "승", saves: "세이브" };
          if (check.stat === "contender") return `가을야구권 ${check.met ? "충족" : "미달"}`;
          const format = (value: number) => check.stat === "ops" || check.stat === "avg" ? formatRate(value) : ["era", "war"].includes(check.stat) ? formatTwoDecimals(value) : String(Math.ceil(value));
          return `${labels[check.stat] ?? check.stat} ${format(check.value)} / ${format(check.threshold)} ${check.lower ? "이하" : "이상"} (${check.met ? "충족" : "미달"})`;
        }).join(" · ")}</li>)}</ul>
      </details>}
      <h3 className={modal.subtitle}>타이틀 경쟁</h3>
      <ul className={modal.races}>
        {races.map((race) => {
          const [mine, rival] = formatStat(race);
          return (
            <li key={race.award.code} className={race.won ? modal.raceWon : undefined}>
              <strong>{race.award.name}</strong>
              <span>
                <span>나 {mine}</span> · <span>경쟁자 {rival}</span>
              </span>
              <em>{resultOf(race)}</em>
            </li>
          );
        })}
      </ul>
      <p className={modal.note}>타이틀은 팀 순위와 상관없이 1위 경쟁자보다 기록이 좋으면 받아요. 놓친 타이틀의 순위는 1위와의 기록 차이로 어림한 값이에요. 리그 MVP만 가을야구권 팀에서 나와요.</p>
    </>
  );
}
