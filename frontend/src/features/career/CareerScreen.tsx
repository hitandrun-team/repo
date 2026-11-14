"use client";

import { EmptyCareer } from "@/components/EmptyCareer";
import { NewCareerButton } from "@/components/NewCareerButton";
import { HighSchoolHistory } from "@/components/SchoolRecords";
import { statItems } from "@/components/StatCards";
import { StatNotes } from "@/components/StatNotes";
import styles from "@/components/game.module.css";
import { findAward } from "@/content/awards";
import { findInjuryName, isSeasonOut } from "@/content/injuries";
import { CONTRACT_TYPE_LABELS } from "@/content/labels";
import { TeamName } from "@/components/TeamName";
import { ECONOMY } from "@/content/tuning";
import {
  sumBattingLines,
  sumPitchingLines,
  type Contract,
  type GameState,
} from "@/engine";
import { formatSalary, regularBatting, regularPitching } from "@/lib/stats";
import { useGame } from "@/store/GameProvider";
import { RetirePrompt } from "@/features/account/RetirePrompt";
import { CareerCard } from "./CareerCard";
import { CareerHead } from "./CareerHead";
import { PostCareer } from "./PostCareer";
import { CareerTrajectory, CareerVerdict, FeaturedSeasons, NextMilestones, TrophyCase } from "./CareerStory";
import { CareerJourney } from "./CareerJourney";
import { CareerMoney } from "./CareerMoney";
import cardCss from "./careerCard.module.css";
import { SeasonTable } from "./SeasonTable";

// 통산 기록표: 정규시즌과 포스트시즌을 한 줄씩. 수비 세부 기록은 시즌 기록표에서 본다
const HIDDEN_IN_TOTALS = new Set(["수비율", "실책", "호수비"]);

export function Totals({ game }: { game: GameState }) {
  const { history } = game;
  const isBatter = game.player.playerType === "batter";
  const { position } = game.player;
  const postseasons = history.filter((season) => season.postseason).length;
  const injuries = history.reduce(
    (sum, season) => sum + season.injuries.length,
    0,
  );
  const missed = history.reduce((sum, season) => sum + season.gamesMissed, 0);
  const earnings = history.reduce((sum, season) => sum + season.salary, 0);
  const bestOvr = Math.max(...history.map((season) => season.ovrEnd));
  const awards = history.reduce((sum, season) => sum + season.awards.length, 0);
  // 진행 중인 시즌은 아직 세지 않는다. 시즌 기록표의 통산 줄은 진행 중인 시즌까지 더한다
  const playing = Boolean(game.season.batting?.first_half ?? game.season.pitching?.first_half) && game.phase !== "wrap_up";

  const itemsOf = (split: "regular" | "postseason") => {
    const items = isBatter
      ? statItems(
          sumBattingLines(
            history.map((season) =>
              split === "regular"
                ? regularBatting(season)
                : season.batting?.postseason,
            ),
          ),
          undefined,
          position,
        )
      : statItems(
          undefined,
          sumPitchingLines(
            history.map((season) =>
              split === "regular"
                ? regularPitching(season)
                : season.pitching?.postseason,
            ),
          ),
          position,
        );
    return items.filter((item) => !HIDDEN_IN_TOTALS.has(item.label));
  };
  const rows: [string, ReturnType<typeof itemsOf>][] = [
    ["정규시즌", itemsOf("regular")],
  ];
  if (postseasons > 0)
    rows.push([`포스트시즌 ${postseasons}회`, itemsOf("postseason")]);

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>{playing ? "통산 기록 (마친 시즌)" : "통산 기록"}</h2>
      <StatNotes batter={isBatter} />
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.cellTeam}>구분</th>
              {rows[0][1].map((item) => (
                <th key={item.label}>{item.label}{(item.label === "wRC+" || item.label === "dWAR") && " (모형)"}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, items]) => (
              <tr key={label}>
                <th scope="row" className={styles.cellTeam}>
                  {label}
                </th>
                {items.map((item) => (
                  <td key={item.label}>{item.value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.money}>
        {history.length}시즌 · 최고 OVR {bestOvr} · 통산 연봉{" "}
        {formatSalary(earnings)} · 수상 {awards}회 · 부상 {injuries}회, {missed}
        경기 결장
      </p>
    </section>
  );
}

// 은퇴한 커리어를 한눈에 정리한다
function RetirementSummary({ game }: { game: GameState }) {
  const { history } = game;
  if (game.careerStatus !== "retired" || history.length === 0) return null;

  const best = history.reduce((a, b) => (b.ovrEnd > a.ovrEnd ? b : a));
  const firstTeamSeasons = history.filter(
    (season) => season.level === "first_team",
  ).length;
  const postseasons = history.filter((season) => season.postseason).length;
  const champions = history.filter((season) => season.champion).length;
  const awards = history.reduce((sum, season) => sum + season.awards.length, 0);

  return (
    <section className={styles.notice}>
      <strong>은퇴 요약</strong>
      <p>
        {history[0].year}~{history[history.length - 1].year}년 ·{" "}
        {history.length}시즌 · 1군 {firstTeamSeasons}시즌
      </p>
      <p>
        전성기 {best.year}년 OVR {best.ovrEnd} · 가을야구 {postseasons}회 · 우승{" "}
        {champions}회 · 수상 {awards}회
      </p>
      <div className={styles.actions}>
        <NewCareerButton />
      </div>
    </section>
  );
}

// 같은 구단과 해마다 맺은 재계약은 한 줄로 묶는다 (기간과 연봉 변화만 보여 준다)
type ContractRow = { first: Contract; last: Contract };

function contractRows(contracts: Contract[]): ContractRow[] {
  const rows: ContractRow[] = [];
  for (const contract of contracts) {
    const prev = rows[rows.length - 1];
    if (
      prev &&
      contract.type === "re_sign" &&
      prev.last.teamCode === contract.teamCode &&
      prev.first.type === "re_sign"
    ) {
      prev.last = contract;
    } else {
      rows.push({ first: contract, last: contract });
    }
  }
  return rows;
}

const yearOf = (season: number) => ECONOMY.startYear + season - 1;

export function ContractHistory({ game }: { game: GameState }) {
  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>계약 이력</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>시즌</th>
              <th>구분</th>
              <th className={styles.cellTeam}>구단</th>
              <th>연봉</th>
            </tr>
          </thead>
          <tbody>
            {contractRows(game.contracts).map(({ first, last }) => (
              <tr key={first.startSeason}>
                <th scope="row">
                  {first === last
                    ? yearOf(first.startSeason)
                    : `${yearOf(first.startSeason)}–${yearOf(last.endSeason)}`}
                </th>
                <td>{CONTRACT_TYPE_LABELS[first.type]}</td>
                <td className={styles.cellTeam}>
                  <TeamName code={first.teamCode} withLeague />
                </td>
                <td>
                  {first === last || first.salary === last.salary
                    ? formatSalary(first.salary)
                    : `${formatSalary(first.salary)} → ${formatSalary(last.salary)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// 같은 상은 묶어서 몇 번, 어느 해에 받았는지 보여 준다
export function AwardHistory({ game }: { game: GameState }) {
  const years = new Map<string, number[]>();
  for (const season of game.history) {
    for (const code of season.awards) {
      const name = findAward(code)?.name ?? code;
      years.set(name, [...(years.get(name) ?? []), season.year]);
    }
  }
  if (years.size === 0) return null;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>수상 이력</h2>
      <ul className={styles.awards}>
        {[...years].map(([name, list]) => (
          <li key={name}>
            <strong>
              {name} {list.length}회
            </strong>
            <span>{list.join(", ")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function InjuryHistory({ game }: { game: GameState }) {
  const rows = game.history.flatMap((season) =>
    season.injuries.map((injury) => ({ year: season.year, injury })),
  );
  if (rows.length === 0) return null;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>부상 이력</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>시즌</th>
              <th>부상</th>
              <th>경기</th>
              <th>결장</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ year, injury }) => (
              <tr key={`${year}-${injury.gameNumber}`}>
                <th scope="row">{year}</th>
                <td>{findInjuryName(injury.code)}</td>
                <td>{injury.gameNumber}번째</td>
                <td>
                  {injury.games}경기{isSeasonOut(injury) && " (시즌 아웃)"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// 기록 부분. 은퇴했으면 카드 아래에서 한 박자 늦게 떠오른다
function CareerRecords({ game }: { game: GameState }) {
  return (
    <>
      {game.history.length > 0 ? (
        <Totals game={game} />
      ) : (
        <p className={styles.hint}>프로 첫 시즌이 끝나면 통산 기록이 쌓여요.</p>
      )}
      <SeasonTable game={game} />
      {/* 수상은 위의 진열장에서 보여 준다. AwardHistory는 경기 화면 기록 탭이 쓴다 */}
      {game.contracts.length > 0 && <ContractHistory game={game} />}
      <InjuryHistory game={game} />
      <HighSchoolHistory game={game} />
    </>
  );
}

export function CareerScreen() {
  const { store, dispatch } = useGame();
  const { game } = store;

  if (!store.ready) return null;
  if (!game) return <EmptyCareer />;

  if (game.careerStatus === "retired" && game.history.length > 0) {
    return (
      <>
        <CareerCard game={game} />
        <RetirePrompt game={game} />
        <div className={cardCss.after}>
          <RetirementSummary game={game} />
          <PostCareer game={game} onAct={(action) => dispatch({ type: "act", action })} />
          <CareerVerdict game={game} />
          <CareerTrajectory game={game} />
          <FeaturedSeasons game={game} />
          <TrophyCase game={game} />
          <CareerJourney game={game} />
          <CareerMoney game={game} />
          <CareerRecords game={game} />
        </div>
      </>
    );
  }

  return (
    <>
      <CareerHead game={game} />
      <CareerVerdict game={game} />
      <CareerTrajectory game={game} />
      <NextMilestones game={game} />
      <FeaturedSeasons game={game} />
      <TrophyCase game={game} />

      <CareerJourney game={game} />
      <CareerMoney game={game} />
      <CareerRecords game={game} />
    </>
  );
}
