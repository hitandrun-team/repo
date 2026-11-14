"use client";

import { useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { StatCards } from "@/components/StatCards";
import { TeamName } from "@/components/TeamName";
import { FUTURES_GROUP_LABELS, JAPAN_GROUP_LABELS, futuresGroupOf } from "@/content/teams";
import styles from "@/components/game.module.css";
import { findEvent } from "@/content/events";
import { levelLabel, POSTSEASON_STAGE_LABELS, SPLIT_LABELS } from "@/content/labels";
import {
  GAMES_PER_HALF,
  isFuturesStandings,
  eventChance,
  postseasonCut,
  rankStatus,
  statusEffects,
  sumBattingLines,
  sumPitchingLines,
  type EventRecord,
  type GameLogEntry,
  type GameState,
  type PendingEvent,
  type RankStatus,
  type SeriesProgress,
  type Split,
  type Status,
  type TeamRecord,
} from "@/engine";
import { describeEffect } from "@/lib/effects";
import { battingTones, buildEventHighlights, buildHighlights, pitchingTones, rankTone } from "@/lib/highlights";
import { regularBatting, regularPitching } from "@/lib/stats";
import type { Playback } from "@/store/gameReducer";
import { formNumber, formTone } from "./formText";
import modal from "./modal.module.css";
import story from "./story.module.css";
import { keyMoments } from "@/lib/story";
import { useReducedMotion } from "@/lib/motion";
import { MatchScene } from "./MatchScene";

// 경기 하나를 보여 주는 시간(밀리초)
const NORMAL_DELAY = 90;
const FAST_DELAY = 25;
const VISIBLE_HIGHLIGHTS = 5;
const MOMENT_GAMES = 6;

const BATTER_CARDS = ["타율", "안타", "홈런", "타점", "도루", "WAR", "수비율", "호수비"];
const STARTER_CARDS = ["승", "패", "평균자책점", "이닝", "탈삼진", "WAR"];
const RELIEVER_CARDS = ["세이브", "홀드", "평균자책점", "이닝", "탈삼진", "WAR"];

// 숫자가 오를 때 튀어 오르는 기록. 비율 기록은 뺀다
const POP_CARDS = ["안타", "홈런", "타점", "도루", "호수비", "승", "세이브", "홀드", "탈삼진"];

const REGULAR_GAMES = GAMES_PER_HALF * 2;

const RANK_CLASSES = { accent: modal.rankAccent, special: modal.rankSpecial };

// 지금까지 치른 경기의 누적 기록. 정규시즌은 이전 경기부터 이어 가고, 포스트시즌은 따로 센다
function totalsSoFar(before: GameState, log: GameLogEntry[], shown: number) {
  const played = log.slice(0, shown);
  const inPostseason = log[Math.max(shown - 1, 0)]?.split === "postseason";
  const games = played.filter((game) => (game.split === "postseason") === inPostseason);
  const team = { ...before.season.team };
  for (const game of played) {
    if (game.split === "postseason") continue;
    if (game.teamWon) team.wins++;
    else team.losses++;
  }
  return {
    inPostseason,
    team,
    batting: sumBattingLines([inPostseason ? undefined : regularBatting(before.season), ...games.map((game) => game.batting)]),
    pitching: sumPitchingLines([
      inPostseason ? undefined : regularPitching(before.season),
      ...games.map((game) => game.pitching),
    ]),
  };
}

function gapText({ target, gap }: RankStatus): string {
  return gap > 0 ? `${target}위와 ${gap}경기 차` : `${target}위와 승차 없음`;
}

type RankRowProps = { status: RankStatus; team: TeamRecord; game: GameState; inPostseason: boolean; series?: SeriesProgress };

// 팀 순위와 가을야구 경쟁 상황
function RankRow({ status, team, game, inPostseason, series }: RankRowProps) {
  const futuresGroup = isFuturesStandings(game.season.standings) ? futuresGroupOf(game.teamCode) : undefined;
  const japanGroup = game.season.standings.find((row) => row.teamCode === game.teamCode)?.group;
  const tone = rankTone(status.rank, game.level, postseasonCut(game.teamCode, game.season.standings));
  const started = team.wins + team.losses > 0;
  const tag = status.rank === 1 ? "선두" : tone ? "가을야구권" : null;

  return (
    <p className={`${modal.rank} ${tone ? RANK_CLASSES[tone] : ""}`}>
      <strong>{started ? `${status.rank}위` : "개막"}</strong>
      <span>
        {levelLabel(game.level, game.teamCode)}{futuresGroup && ` ${FUTURES_GROUP_LABELS[futuresGroup]}`}{japanGroup && ` ${JAPAN_GROUP_LABELS[japanGroup]}`} · {team.wins}승 {team.losses}패
      </span>
      {started && !inPostseason && <span>{gapText(status)}</span>}
      {started && tag && !inPostseason && <span className={modal.tag}>{tag}</span>}
      {series && (
        <span>
          vs <TeamName code={series.opponent} /> {series.wins}승 {series.losses}패
        </span>
      )}
      {inPostseason && <span className={modal.tag}>{series ? POSTSEASON_STAGE_LABELS[series.stage] : "포스트시즌"}</span>}
    </p>
  );
}

type EventPanelProps = { game: GameState; event: PendingEvent; onChoose: (option: number) => void };

function EventPanel({ game, event, onChoose }: EventPanelProps) {
  const content = findEvent(event.code);
  if (!content) return null;

  return (
    <section className={modal.event} aria-label="이벤트">
      <span className={modal.eventTag}>{event.gameNumber}경기 뒤 이벤트</span>
      <h3>{content.title}</h3>
      <p>{content.text}</p>
      <div className={modal.options}>
        {content.options.map((option, index) => (
          <button key={option.label} type="button" autoFocus={index === 0} onClick={() => onChoose(index)}>
            {option.label}
            <small>{option.chance === undefined ? "확정" : `성공 확률 ${Math.round(eventChance(option, game) * 100)}%`}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

type EventResultProps = { game: GameState; record: EventRecord; onConfirm: () => void };

// 이벤트를 고른 결과를 보여 주는 작은 팝업. 확인을 누르면 남은 경기가 이어진다
function EventResult({ game, record, onConfirm }: EventResultProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const option = findEvent(record.code)?.options[record.option];

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  if (!option) return null;
  const outcome = record.success ? option.success : (option.failure ?? option.success);
  const effect = describeEffect(outcome.effect, game.player);
  const tag = option.chance === undefined ? "결과" : record.success ? "성공" : "실패";

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onConfirm} aria-labelledby="event-result-title">
      <span className={record.success ? modal.resultGood : modal.resultBad}>{tag}</span>
      <h3 id="event-result-title">{outcome.text}</h3>
      {effect && <p>{effect}</p>}
      <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
        확인
      </button>
    </dialog>
  );
}

// 몸 상태 한 줄: 경기를 치르는 동안 컨디션·사기·피로가 움직이고, 그 합이 경기력에 얼마나 더해지는지 보여 준다 (FE.md 💬G26)
function FormRow({ status }: { status: Status }) {
  const effects = statusEffects(status);
  const tone = formTone(effects.total);
  return (
    <p className={`${modal.formRow} ${modal[`form_${tone}`]}`}>
      <strong>
        {tone === "flat" ? "경기력 평소대로" : `경기력 ${tone === "up" ? "▲" : "▼"} ${formNumber(effects.total)}`}
      </strong>
      <span>컨디션 {Math.round(status.condition)}</span>
      <span>사기 {Math.round(status.morale)}</span>
      <span>피로 {Math.round(status.fatigue)}</span>
    </p>
  );
}

type Props = {
  game: GameState;
  playback: Playback;
  onChoose: (option: number) => void;
  onClose: () => void;
};

// 경기를 치르는 동안 뜨는 팝업. 결과는 이미 저장돼 있고, 경기별 기록을 차례로 보여 주기만 한다.
// 이벤트가 나오면 그 경기에서 멈추고, 답하면 남은 경기가 log에 이어 붙는다
export function PlaybackModal({ game, playback, onChoose, onClose }: Props) {
  const { before, log } = playback;
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // 움직임을 줄이는 설정을 켠 사용자에게는 바로 결과를 보여 준다
  const reducedMotion = useReducedMotion();
  const [counted, setCounted] = useState(0);
  const [skipping, setSkipping] = useState(reducedMotion);
  const [fast, setFast] = useState(false);
  // 고른 이벤트가 시즌 이벤트 목록의 몇 번째인지. 값이 있는 동안은 결과 팝업을 띄우고 경기를 멈춘다
  const [resultIndex, setResultIndex] = useState<number | null>(null);
  const result = resultIndex === null ? undefined : game.season.events[resultIndex];
  const shown = skipping || reducedMotion ? log.length : counted;
  const done = shown >= log.length;
  const event = done ? game.pendingEvent : null;

  const moments = useMemo(() => keyMoments(log, before), [log, before]);
  const highlights = useMemo(
    () =>
      [...buildHighlights(log, before), ...buildEventHighlights(game, before)].sort((a, b) => a.gameNumber - b.gameNumber),
    [log, before, game],
  );

  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      // 첫 버튼으로 자동 스크롤되면 새 구장 장면과 진행 제목이 가려진다.
      heading.current?.focus({ preventScroll: true });
      dialog.current.scrollTop = 0;
    }
  }, []);

  useEffect(() => {
    if (done || result) return;
    const timer = setTimeout(() => setCounted((count) => count + 1), fast ? FAST_DELAY : NORMAL_DELAY);
    return () => clearTimeout(timer);
  }, [counted, fast, done, result]);

  const totals = totalsSoFar(before, log, shown);
  const lastEntry = shown > 0 ? log[shown - 1] : undefined;
  const status = lastEntry?.rank ?? rankStatus(before.season.standings, before.teamCode, before.level);

  // 진행바는 이번 구간 안에서 몇 경기째인지 보여 준다. 후반기는 73경기부터 시작한다
  const startsAtSecondHalf = before.phase === "allstar" || before.phase === "second_half";
  const splitStart = startsAtSecondHalf ? GAMES_PER_HALF : 0;
  const lastGame = lastEntry?.gameNumber ?? before.season.team.wins + before.season.team.losses;
  // 포스트시즌은 몇 경기를 치를지 미리 보이면 결과를 알게 되므로 치른 경기 수만 보여 준다
  const postseasonGame = lastGame - REGULAR_GAMES;
  const total = GAMES_PER_HALF;
  const progress = Math.min(total, lastGame - splitStart);

  // 중요 장면: 프로 첫 기록·부상 복귀·통산 이정표·시리즈를 끝낸 경기. 그 경기 뒤 몇 경기 동안만 짧게 띄운다
  const moment = moments.filter((item) => item.gameNumber <= lastGame && lastGame - item.gameNumber < MOMENT_GAMES).pop();

  // 포스트시즌에 들어가면 그 기록만 순서대로 보여 준다
  const recent = highlights
    .filter((highlight) => highlight.gameNumber <= lastGame && (!totals.inPostseason || highlight.gameNumber > REGULAR_GAMES))
    .slice(-VISIBLE_HIGHLIGHTS)
    .reverse();

  const split: Split = totals.inPostseason ? "postseason" : startsAtSecondHalf ? "second_half" : "first_half";
  const isBatter = before.player.playerType === "batter";
  const cards = isBatter ? BATTER_CARDS : before.player.position === "SP" ? STARTER_CARDS : RELIEVER_CARDS;

  function choose(option: number) {
    setCounted(shown);
    setSkipping(reducedMotion);
    setResultIndex(game.season.events.length);
    onChoose(option);
  }

  // Esc를 누르면 진행 중에는 건너뛴다. 이벤트는 답해야 하고, 끝난 뒤에는 그대로 닫힌다
  function handleCancel(cancel: SyntheticEvent) {
    if (done && !event) return;
    cancel.preventDefault();
    setSkipping(true);
  }

  // Esc를 빠르게 두 번 누르면 브라우저가 막을 수 없이 닫는다. 이벤트가 남아 있으면 다시 연다
  function handleClose() {
    if (game.pendingEvent) dialog.current?.showModal();
    else onClose();
  }

  return (
    <>
      <dialog
        ref={dialog}
        className={modal.dialog}
        onCancel={handleCancel}
        onClose={handleClose}
        aria-labelledby="playback-title"
      >
        <h2 id="playback-title" className={modal.title} ref={heading} tabIndex={-1}>
          {SPLIT_LABELS[split]} {done && !event ? "종료" : "진행 중"}
        </h2>

        <div
          className={modal.track}
          role="progressbar"
          aria-label="경기 진행"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={progress}
        >
          <span className={modal.fill} style={{ width: totals.inPostseason ? "100%" : `${(progress / total) * 100}%` }} />
        </div>
        <p className={modal.progress}>
          <span>
            {totals.inPostseason ? `포스트시즌 ${postseasonGame}경기째` : `${progress} / ${total}경기`}
          </span>
          <span>출전 {isBatter ? totals.batting.games : totals.pitching.games}경기</span>
        </p>

        <MatchScene player={before.player} playing={!done && !result} fast={fast} />
        <RankRow status={status} team={totals.team} game={before} inPostseason={totals.inPostseason} series={lastEntry?.series} />
        <FormRow status={lastEntry?.status ?? before.status} />

        <StatCards
          batting={isBatter ? totals.batting : undefined}
          pitching={isBatter ? undefined : totals.pitching}
          position={before.player.position}
          only={cards}
          tones={isBatter ? battingTones(totals.batting) : pitchingTones(totals.pitching)}
          pop={POP_CARDS}
        />

        {event ? (
          <EventPanel game={game} event={event} onChoose={choose} />
        ) : (
          <>
            {moment && (
              <p key={`${moment.gameNumber}-${moment.text}`} className={story.moment} role="status">
                {moment.text}
              </p>
            )}
            <ul className={modal.highlights}>
              {recent.length === 0 && <li className={modal.waiting}>경기가 진행되고 있어요</li>}
              {recent.map((highlight) => (
                <li key={`${highlight.gameNumber}-${highlight.text}`} className={modal[highlight.tone]}>
                  <span>{highlight.gameNumber > REGULAR_GAMES ? `PS ${highlight.gameNumber - REGULAR_GAMES}` : `${highlight.gameNumber}경기`}</span>
                  {highlight.text}
                </li>
              ))}
            </ul>
          </>
        )}

        {!event && (
          <div className={styles.actions}>
            {done ? (
              <button type="button" className={styles.primary} onClick={() => dialog.current?.close()} autoFocus>
                결과 보기
              </button>
            ) : (
              <>
                <button type="button" onClick={() => setFast((value) => !value)}>
                  {fast ? "보통 속도" : "빠르게"}
                </button>
                <button type="button" onClick={() => setSkipping(true)}>
                  건너뛰기
                </button>
              </>
            )}
          </div>
        )}
      </dialog>
      {result && <EventResult game={game} record={result} onConfirm={() => setResultIndex(null)} />}
    </>
  );
}
