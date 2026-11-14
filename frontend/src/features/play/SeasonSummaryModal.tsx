"use client";

import { useEffect, useRef } from "react";
import { StatCards } from "@/components/StatCards";
import { StatNotes } from "@/components/StatNotes";
import { AllStarRecord } from "@/components/AllStarRecord";
import styles from "@/components/game.module.css";
import { findAward } from "@/content/awards";
import { levelLabel } from "@/content/labels";
import { TeamName } from "@/components/TeamName";
import { postseasonCut, type GameState } from "@/engine";
import { battingTones, pitchingTones, rankTone } from "@/lib/highlights";
import { postseasonLabel } from "@/lib/postseason";
import { formatSalary, regularBatting, regularPitching } from "@/lib/stats";
import { PostseasonBracket } from "./PostseasonBracket";
import { StandingsTable } from "./StandingsTable";
import { TitleRaces } from "./TitleRaces";
import modal from "./modal.module.css";
import story from "./story.module.css";
import { keyStats, seasonVerdict } from "@/lib/story";

const RANK_CLASSES = { accent: modal.rankAccent, special: modal.rankSpecial };

// 수비 능력치의 시즌 결과도 결산에서 확인한다.
const BATTER_CARDS = ["경기", "타율", "출루율", "장타율", "OPS", "안타", "홈런", "타점", "득점", "도루", "WAR", "수비율", "실책", "호수비", "볼넷", "삼진", "BB%", "K%", "ISO", "BABIP", "wRC+", "dWAR"];
const PITCHER_CARDS = ["경기", "승", "패", "세이브", "홀드", "이닝", "평균자책점", "WHIP", "탈삼진", "피홈런", "WAR", "퀄리티 스타트", "완투", "볼넷", "피안타", "상대한 타자", "K%", "BB%"];

type Props = { game: GameState; onClose: () => void };

// 결산 대표 장면: 실제 기록으로 정한 시즌 한 줄 평과 대표 기록 몇 개
function SeasonScene({ game, record }: { game: GameState; record: GameState["history"][number] }) {
  const verdict = seasonVerdict(game, record);
  return (
    <div className={modal.scene}>
      <strong>{verdict.title}</strong>
      <span>{verdict.reason}</span>
      <span>
        {keyStats(game, record)
          .map(([label, value]) => `${label} ${value}`)
          .join(" · ")}
      </span>
    </div>
  );
}

// 시즌이 끝나면 뜨는 결산 팝업. 순위, 기록, 수상, 연봉을 한곳에서 보여 준다 (GAME_RULES 2.3)
export function SeasonSummaryModal({ game, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const record = game.history[game.history.length - 1];

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    // 팝업은 처음 초점을 스크롤되는 기록 칸에 준다. 엔터로 바로 닫을 수 있게 확인 버튼으로 옮긴다
    confirm.current?.focus();
  }, []);

  if (!record) return null;

  const isBatter = game.player.playerType === "batter";
  // 타이틀과 수상은 정규시즌 기록으로 정하므로 결산도 정규시즌 기록을 먼저 보여 준다. 포스트시즌은 대진 아래에 따로
  const batting = regularBatting(record);
  const pitching = regularPitching(record);
  const tone = record.rank ? rankTone(record.rank, record.level, postseasonCut(record.teamCode, game.season.standings)) : undefined;
  const awards = record.awards.flatMap((code) => findAward(code) ?? []);
  const prize = awards.reduce((sum, award) => sum + (award.effect.money ?? 0), 0);

  return (
    <dialog
      ref={dialog}
      className={`${modal.dialog} ${modal.summaryDialog} ${modal.seasonDialog}`}
      onClose={onClose}
      aria-labelledby="season-summary-title"
    >
      <div className={modal.summaryBody}>
        <p className={modal.overline}>
          <TeamName code={record.teamCode} withLeague /> · {levelLabel(record.level, record.teamCode)} · 만 {record.age}세 · OVR {record.ovrEnd}
        </p>
        <h2 id="season-summary-title" className={modal.title}>
          {record.year}년 시즌 결산
        </h2>

        <p className={`${modal.rank} ${tone ? RANK_CLASSES[tone] : ""}`}>
          <strong>{record.rank ? `${record.rank}위` : "순위 없음"}</strong>
          <span>
            {record.team.wins}승 {record.team.losses}패
          </span>
          {record.level === "first_team" && (
            <span className={modal.tag}>{record.postseason ? postseasonLabel(record) : "가을야구 탈락"}</span>
          )}
        </p>

        <SeasonScene game={game} record={record} />
        <AllStarRecord record={record.allStar} />
        {record.goalPaid && (
          <p className={story.moment} role="status">
            구단주: &ldquo;약속은 약속이지. 보너스는 입금했네.&rdquo; · 목표 달성 보너스 {formatSalary(record.goalPaid)}
          </p>
        )}

        <h3 className={modal.subtitle}>정규시즌 기록</h3>
        <StatCards
          batting={isBatter ? batting : undefined}
          pitching={isBatter ? undefined : pitching}
          position={game.player.position}
          only={isBatter ? BATTER_CARDS : PITCHER_CARDS}
          tones={isBatter ? battingTones(batting) : pitchingTones(pitching)}
        />

        {awards.length > 0 && (
          <>
            <h3 className={modal.subtitle}>수상</h3>
            <ul className={modal.awards}>
              {awards.map((award) => (
                <li key={award.code}>
                  {award.name}
                  {award.effect.money && <span>상금 {formatSalary(award.effect.money)}</span>}
                </li>
              ))}
            </ul>
          </>
        )}

        <StatNotes batter={isBatter} />
        <TitleRaces game={game} record={record} />

        {record.postseason && record.bracket.length > 0 && (
          <>
            <h3 className={modal.subtitle}>포스트시즌</h3>
            <PostseasonBracket bracket={record.bracket} teamCode={record.teamCode} />
            <StatCards
              batting={isBatter ? record.batting?.postseason : undefined}
              pitching={isBatter ? undefined : record.pitching?.postseason}
              position={game.player.position}
              only={isBatter ? BATTER_CARDS : PITCHER_CARDS}
            />
          </>
        )}

        <h3 className={modal.subtitle}>{levelLabel(record.level, record.teamCode)} 순위표</h3>
        <StandingsTable game={game} />

        <p className={modal.money}>
          <span>연봉 {formatSalary(record.salary)}</span>
          {prize > 0 && <span>상금 {formatSalary(prize)}</span>}
          {record.goalPaid && <span>목표 보너스 {formatSalary(record.goalPaid)}</span>}
          <span>보유 자금 {formatSalary(game.money)}</span>
        </p>
      </div>

      <button ref={confirm} type="button" className={`${styles.primary} ${modal.confirm}`} onClick={() => dialog.current?.close()}>
        확인
      </button>
      {/* 화면에서는 오른쪽 위에 뜬다. 처음 초점이 확인 버튼에 가도록 확인 버튼 뒤에 둔다 */}
      <button type="button" className={modal.close} onClick={() => dialog.current?.close()} aria-label="결산 닫기">
        ✕
      </button>
    </dialog>
  );
}
