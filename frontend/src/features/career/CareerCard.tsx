"use client";

import Image from "next/image";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { ARCHETYPE_LABELS, POSITION_LABELS } from "@/content/labels";
import { findTeam } from "@/content/teams";
import { sumBattingLines, sumPitchingLines, type GameState } from "@/engine";
import { specOfPlayer } from "@/lib/character/avatar";
import { CARD_TIER_LABELS, cardTier, summarizeCareer, topAwards } from "@/lib/careerCard";
import { avg, era, formatInnings, formatRate, formatSalary, formatTwoDecimals, ops, regularBatting, regularPitching, whip } from "@/lib/stats";
import css from "./careerCard.module.css";

// 카드 가운데 통산 기록 6칸
function statTiles(game: GameState): [string, string][] {
  const { history, player } = game;
  if (player.playerType === "batter") {
    const line = sumBattingLines(history.map(regularBatting));
    return [
      ["경기", String(line.games)],
      ["타율", formatRate(avg(line))],
      ["홈런", String(line.hr)],
      ["타점", String(line.rbi)],
      ["안타", String(line.hits)],
      ["OPS", formatRate(ops(line))],
    ];
  }
  const line = sumPitchingLines(history.map(regularPitching));
  const common: [string, string][] = [
    ["평균자책점", formatTwoDecimals(era(line))],
    ["탈삼진", String(line.so)],
  ];
  if (player.position === "SP") {
    return [["경기", String(line.games)], ["승", String(line.wins)], ...common, ["이닝", formatInnings(line.outs)], ["WHIP", formatTwoDecimals(whip(line))]];
  }
  return [["경기", String(line.games)], ["세이브", String(line.saves)], ["홀드", String(line.holds)], ...common, ["이닝", formatInnings(line.outs)]];
}

// 은퇴한 선수를 한 장의 카드로 정리한다. 처음 볼 때 카드가 돌며 들어오고 빛이 한 번 지나간다
export function CareerCard({ game }: { game: GameState }) {
  const { history, player } = game;
  if (history.length === 0) return null;

  const summary = summarizeCareer(history);
  const tier = cardTier(summary);
  const earnings = history.reduce((sum, season) => sum + season.salary, 0);
  const headline = topAwards(history);

  return (
    <div className={css.stage}>
      <article className={`${css.card} ${css[tier]}`} aria-label={`${player.name} 커리어 카드`}>
        <div className={css.inner}>
          <header className={css.top}>
            <span className={css.tier}>{CARD_TIER_LABELS[tier]}</span>
            <span>
              {summary.firstYear}–{summary.lastYear}
            </span>
          </header>

          <div className={css.portrait}>
            <PlayerAvatar spec={specOfPlayer(player)} background className={css.avatar} />
          </div>

          <div className={css.identity}>
            <h2 className={css.name}>{player.name}</h2>
            <p className={css.role}>
              {POSITION_LABELS[player.position]} · {ARCHETYPE_LABELS[player.archetype]} · 등번호 {player.look.number}
            </p>
          </div>

          <ul className={css.teams} aria-label="뛴 구단">
            {[player.school, ...summary.teams].map((code) => (
              <li key={code} title={findTeam(code)?.name}>
                <Image src={`/teams/${code}.png`} alt={findTeam(code)?.name ?? code} width={24} height={24} unoptimized />
              </li>
            ))}
          </ul>

          <dl className={css.stats}>
            {statTiles(game).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <ul className={css.badges}>
            <li>{summary.seasons}시즌</li>
            <li>최고 OVR {summary.bestOvr}</li>
            <li>우승 {summary.champions}회</li>
            <li>수상 {summary.awards}회</li>
          </ul>
          {headline.length > 0 && <p className={css.headline}>{headline.join(" · ")}</p>}
          <p className={css.earnings}>통산 연봉 {formatSalary(earnings)}</p>
        </div>
      </article>
    </div>
  );
}
