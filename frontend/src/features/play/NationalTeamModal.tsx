"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/components/game.module.css";
import modal from "./modal.module.css";
import drama from "./nationalTeam.module.css";
import { StatCards } from "@/components/StatCards";
import { CountryFlag } from "@/components/CountryFlag";
import { nationalLabel, sumBattingLines, sumPitchingLines, type Action, type GameState } from "@/engine";
import { nationalPlayback, nationalRound } from "@/lib/nationalPlayback";
import { useReducedMotion } from "@/lib/motion";
import { MatchScene } from "./MatchScene";

export function NationalTeamModal({ game, onAct }: { game: GameState; onAct: (action: Action) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sent = useRef(false);
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const record = game.season.national!;
  const games = record.games ?? [];
  const played = record.status === "played";
  const playback = nationalPlayback(reduced ? games.length * 3 + 1 : step, games.length);
  const { index, phase, shown } = playback;
  const done = played && phase === "done";
  const match = games[index];
  const final = games[2]?.won ?? false;
  const medalExempts = record.medal === "gold" || (record.competition === "olympics" && (record.medal === "silver" || record.medal === "bronze"));
  useEffect(() => { if (dialog.current && !dialog.current.open) dialog.current.showModal(); }, []);
  useEffect(() => { sent.current = false; }, [record.status]);
  useEffect(() => {
    if (!played || reduced || done) return;
    const timer = setTimeout(() => setStep(n => n + 1), playback.duration);
    return () => clearTimeout(timer);
  }, [played, reduced, done, step, playback.duration]);
  function act(action: Action) {
    if (sent.current) return;
    sent.current = true;
    onAct(action);
  }
  const batting = sumBattingLines(games.slice(0, shown).map(g => g.batting));
  const pitching = sumPitchingLines(games.slice(0, shown).map(g => g.pitching));
  const tension = phase === "entrance" ? index === 3 ? "메달의 색이 결정될 마지막 경기예요." : index === 2 ? "한 번의 승부로 결승 진출이 결정돼요." : "태극마크를 달고 그라운드에 들어서요."
    : phase === "playing" ? game.player.playerType === "pitcher" ? "숨을 고르고, 결정구를 던져요." : "투수의 손끝을 바라보며 마지막 공을 기다려요."
    : phase === "medal" ? "경기가 끝났어요. 시상대의 주인공이 발표돼요." : "";
  return <dialog ref={dialog} className={modal.dialog} aria-labelledby="national-title" onCancel={event => event.preventDefault()}>
    <p className={drama.overline}>{game.year} · {nationalLabel(record)}</p>
    <h2 id="national-title" className={modal.title}>{!played ? "국가대표 차출" : done ? "태극마크의 기록" : phase === "medal" ? "시상식" : nationalRound(index, final)}</h2>
    {!played ? <>
      <div className={drama.invitation}><CountryFlag country="KR" /><strong>대한민국 국가대표</strong><p>{game.player.name} 선수에게 태극마크가 주어졌어요.</p></div>
      <p>나라를 대표하는 무대에서, 이번에는 어떤 기록을 남길까요?</p>
      <p className={modal.note}>올림픽은 동메달 이상, 아시안게임은 금메달을 따면 병역을 면제받아요.</p>
      <div className={styles.actions}><button type="button" autoFocus onClick={() => act({ type: "national_decision", participate: true })}>대표팀 합류</button><button type="button" onClick={() => act({ type: "national_decision", participate: false })}>참가 사양</button></div>
    </> : <>
      <ol className={drama.rounds} aria-label="대회 진행">{games.map((_, i) => <li key={i} className={i < shown ? drama.complete : i === index && !done ? drama.current : undefined} aria-current={!done && i === index ? "step" : undefined}>{i < 2 ? `조별 ${i + 1}` : i === 2 ? "준결승" : "메달전"}</li>)}</ol>
      {!done && phase !== "medal" && match && <div className={drama.faceoff}><span><CountryFlag country="KR" />대한민국</span><small>vs</small><span>{match.opponent}</span></div>}
      {phase !== "medal" && <MatchScene key={index} player={game.player} playing={phase === "playing"} fast={false} />}
      {!done && <div key={`${step}-${phase}`} className={`${drama.suspense} ${phase === "playing" ? drama.live : ""}`} aria-live="polite">
        {phase === "result" ? <><strong className={match?.won ? drama.win : undefined}>{match?.won ? "승리" : "패배"}</strong><p>{index === 2 ? match?.won ? "결승으로 향해요. 이제 한 경기 남았어요." : "아직 끝나지 않았어요. 동메달에 도전해요." : index === 3 ? "마지막 승부가 끝났어요." : "다음 승부를 준비해요."}</p></> : <><strong>{phase === "playing" ? "승부의 순간" : phase === "medal" ? "메달 발표를 기다리며" : "경기 시작 전"}</strong><p>{tension}</p><i aria-hidden="true" /></>}
      </div>}
      {shown > 0 && <ul className={drama.results}>{games.slice(0, shown).map((g, i) => <li key={i}><span>{nationalRound(i, final)} · {g.opponent}</span><strong>{g.won ? "승" : "패"}</strong></li>)}</ul>}
      {done && <>
        <section className={`${drama.medal} ${record.medal === "none" ? drama.noMedal : ""}`} aria-live="polite"><span className={drama.medalSeal} aria-hidden="true">{record.medal === "none" ? "KR" : record.medal === "gold" ? "1" : record.medal === "silver" ? "2" : "3"}</span><h3>{({ gold: "금메달", silver: "은메달", bronze: "동메달", none: "도전을 마쳤어요" })[record.medal ?? "none"]}</h3><p>{record.medal === "gold" ? "시상대 가장 높은 곳에 태극기가 올라가요." : record.medal === "none" ? "메달은 놓쳤지만, 태극마크의 기록은 남아요." : "끝까지 싸워 시상대에 올랐어요."}</p></section>
        <StatCards batting={game.player.playerType === "batter" ? batting : undefined} pitching={game.player.playerType === "pitcher" ? pitching : undefined} only={game.player.playerType === "batter" ? ["경기", "안타", "홈런", "타점"] : ["경기", "이닝", "탈삼진", "평균자책점"]} />
        {game.military?.status === "exempt" && medalExempts && <p>국가대표 메달로 병역 면제 자격을 얻었어요.</p>}<p className={modal.note}>대표팀 기록은 정규시즌 기록과 따로 남아요.</p>
      </>}
      <button type="button" autoFocus onClick={() => done ? act({ type: "national_acknowledge" }) : setStep(playback.last)}>{done ? "대회 마치기" : "건너뛰고 결과 보기"}</button>
    </>}
  </dialog>;
}
