"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/components/game.module.css";
import {
  POTENTIAL_MAX_LEVEL,
  canRaisePotential,
  potentialGain,
  potentialOdds,
  potentialPrice,
  type GameState,
  type PotentialAttempt,
  type PotentialMethod,
} from "@/engine";
import { POTENTIAL_SHOP } from "@/content/tuning";
import { useReducedMotion } from "@/lib/motion";
import { formatSalary } from "@/lib/stats";
import modal from "./modal.module.css";
import story from "./story.module.css";

const percent = (value: number) => `${Math.round(value * 100)}%`;
const METHOD_LABELS: Record<PotentialMethod, string> = { money: "자금", coupon: "잠재력 쿠폰" };
// 판정 연출 길이 (밀리초). 건너뛰기를 누르면 바로 결과로 간다
const REVEAL_MS = 1800;

function costText(method: PotentialMethod, game: GameState): string {
  return method === "money" ? formatSalary(potentialPrice(game)) : "쿠폰 1장";
}

function attemptCost(attempt: PotentialAttempt): string {
  return attempt.method === "money" ? formatSalary(attempt.cost) : "쿠폰 1장";
}

// 다음 도전이 되는지 수단별로 알려 준다
function retryText(game: GameState): string {
  const money = canRaisePotential(game, "money");
  const coupon = canRaisePotential(game, "coupon");
  const part = (method: PotentialMethod, problem: string | null) => `${METHOD_LABELS[method]}: ${problem ?? "지금 도전할 수 있어요"}`;
  return `${part("money", money)} / ${part("coupon", coupon)}`;
}

type DialogProps = { game: GameState; method: PotentialMethod; onRaise: (method: PotentialMethod) => void; onClose: () => void };

// 확인 → 짧은 판정 연출 → 결과. 결과는 엔진이 도전할 때 한 번 정해서 potentialLog에 남긴 것을 보여 줄 뿐이다.
// 그래서 닫거나 새로고침해도 다시 뽑지 않는다
function RaiseDialog({ game, method, onRaise, onClose }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  // 같은 순간 여러 번 눌러도 한 번만 보낸다. 상태는 다음 그리기 전까지 바뀌지 않아서 ref로 막는다
  const sent = useRef(false);
  const [logIndex, setLogIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const attempt = logIndex === null ? undefined : game.potentialLog[logIndex];
  const showResult = attempt !== undefined && (revealed || reduced);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (logIndex === null || reduced) return;
    const timer = window.setTimeout(() => setRevealed(true), REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [logIndex, reduced]);

  function confirm() {
    if (sent.current) return;
    sent.current = true;
    setLogIndex(game.potentialLog.length);
    onRaise(method);
  }

  const level = game.potentialLevel;
  const cap = game.player.potentialCap;
  const gain = potentialGain(game, method);
  const odds = potentialOdds(game);

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onClose} aria-labelledby="potential-title">
      {logIndex === null && (
        <>
          <span className={modal.resultGood}>{METHOD_LABELS[method]} 강화</span>
          <h3 id="potential-title">
            {level}단계 → {level + 1}단계 도전
          </h3>
          <dl className={styles.potentialFacts}>
            <div>
              <dt>기본 확률</dt>
              <dd>{percent(odds.base)}</dd>
            </div>
            <div>
              <dt>실패 보정</dt>
              <dd>+{percent(odds.bonus)}</dd>
            </div>
            <div>
              <dt>최종 확률</dt>
              <dd>
                <strong>{percent(odds.chance)}</strong>
              </dd>
            </div>
            <div>
              <dt>성공하면 잠재력 최대</dt>
              <dd>
                {gain > 0 ? `${cap} → ${cap + gain} (+${gain})` : `${cap} · 상한 유지`}
              </dd>
            </div>
            <div>
              <dt>훈련 성장 효율</dt><dd>+{Math.round((level + 1) * POTENTIAL_SHOP.trainingPerLevel * 100)}%</dd>
            </div>
            <div>
              <dt>비용</dt>
              <dd>{costText(method, game)}</dd>
            </div>
          </dl>
          <p>
            실패해도 {method === "money" ? "자금과 이번 시즌 자금 강화 기회" : "쿠폰 1장"}을 써요. 단계와 잠재력은 그대로고, 이 단계의 다음 도전 확률이 5%p 올라요.
            성공하면 훈련 성장 효율도 높아져요. 지금 OVR이 바로 오르지는 않아요.
          </p>
          <div className={styles.actions}>
            <button type="button" autoFocus onClick={() => dialog.current?.close()}>
              그만두기
            </button>
            <button type="button" className={styles.primary} onClick={confirm}>
              도전하기
            </button>
          </div>
        </>
      )}

      {logIndex !== null && !attempt && revealed && (
        <>
          <span className={modal.resultBad}>도전하지 못함</span>
          <h3 id="potential-title">조건이 바뀌어서 도전하지 못했어요</h3>
          <button type="button" autoFocus onClick={() => dialog.current?.close()}>
            닫기
          </button>
        </>
      )}

      {logIndex !== null && !showResult && !(revealed && !attempt) && (
        <>
          <span className={modal.resultNeutral}>판정 중</span>
          <h3 id="potential-title">
            {attempt?.levelBefore ?? level}단계 → {(attempt?.levelBefore ?? level) + 1}단계 · {percent(attempt?.chance ?? odds.chance)}
          </h3>
          {/* 기록지 칸 다섯 개 위로 빨간 실밥이 지나간다 */}
          <div className={story.reveal} aria-hidden="true">
            {Array.from({ length: POTENTIAL_MAX_LEVEL }, (_, index) => (
              <i
                key={index}
                className={index < (attempt?.levelBefore ?? level) ? story.revealDone : index === (attempt?.levelBefore ?? level) ? story.revealNext : undefined}
              />
            ))}
            <span className={story.revealStitch} />
          </div>
          <button type="button" autoFocus onClick={() => setRevealed(true)}>
            건너뛰기
          </button>
        </>
      )}

      {showResult && attempt && (
        <>
          <span className={attempt.success ? modal.resultGood : modal.resultBad}>{attempt.success ? "성공" : "실패"}</span>
          <h3 id="potential-title">
            {attempt.success
              ? `${attempt.levelBefore}단계 → ${attempt.levelBefore + 1}단계`
              : `${attempt.levelBefore}단계 그대로`}
          </h3>
          <dl className={styles.potentialFacts}>
            <div>
              <dt>잠재력 최대</dt>
              <dd>{attempt.success ? `${attempt.capBefore} → ${attempt.capAfter}` : `${attempt.capAfter} 그대로`}</dd>
            </div>
            <div>
              <dt>쓴 비용</dt>
              <dd>{attemptCost(attempt)}</dd>
            </div>
            <div>
              <dt>다음 도전 확률</dt>
              <dd>{game.potentialLevel >= POTENTIAL_MAX_LEVEL ? "5단계 완료" : percent(potentialOdds(game).chance)}</dd>
            </div>
          </dl>
          {attempt.success && <p>훈련 성장 효율 +{Math.round((attempt.levelBefore + 1) * POTENTIAL_SHOP.trainingPerLevel * 100)}%{attempt.capBefore === attempt.capAfter ? " · 최대 OVR은 99를 유지해요." : ""}</p>}
          <p>{retryText(game)}</p>
          {method === "coupon" && canRaisePotential(game, "coupon") === null && (
            <button type="button" onClick={() => {
              if (!sent.current) return;
              sent.current = false;
              setLogIndex(null);
              setRevealed(false);
            }}>쿠폰으로 다시 도전 · 남은 {game.coupons}장</button>
          )}
          <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
            확인
          </button>
        </>
      )}
    </dialog>
  );
}

type Props = { game: GameState; onRaise: (method: PotentialMethod) => void };

// 잠재력 강화 (💬G32). 자금은 시즌마다 한 번, 쿠폰은 가진 만큼. 두 수단이 같은 단계와 실패 보정을 쓴다
export function PotentialShop({ game, onRaise }: Props) {
  const [method, setMethod] = useState<PotentialMethod | null>(null);
  const byMoney = canRaisePotential(game, "money");
  const byCoupon = canRaisePotential(game, "coupon");
  const level = game.potentialLevel;
  const cap = game.player.potentialCap;
  const odds = potentialOdds(game);
  const last = game.potentialLog[game.potentialLog.length - 1];

  return (
    <section className={`${styles.card} ${styles.potentialShop}`}>
      <h2 className={styles.sectionTitle}>잠재력 강화</h2>
      <p className={styles.hint}>강화에 성공하면 최대 OVR과 훈련 성장 효율이 함께 올라요. 최대 OVR이 99여도 남은 단계의 성장 효율은 높일 수 있어요.</p>

      <div className={styles.potentialRow}>
        <strong>강화 단계</strong>
        <span className={styles.potentialStages} aria-label={`${POTENTIAL_MAX_LEVEL}단계 중 ${level}단계`}>
          {Array.from({ length: POTENTIAL_MAX_LEVEL }, (_, index) => (
            <i key={index} className={index < level ? styles.potentialStageDone : undefined} />
          ))}
        </span>
        <span>
          {level}/{POTENTIAL_MAX_LEVEL}단계
        </span>
      </div>
      <p className={styles.hint}>훈련 성장 효율 +{Math.round(level * POTENTIAL_SHOP.trainingPerLevel * 100)}% · 최대 OVR {cap}</p>
      {level < POTENTIAL_MAX_LEVEL && (
        <p className={styles.potentialNext}>
          다음 {level + 1}단계 · 기본 {percent(odds.base)}
          {odds.bonus > 0 && ` + 실패 보정 ${percent(odds.bonus)}`} = <strong>{percent(odds.chance)}</strong> · 잠재력 최대 {cap}
        </p>
      )}

      <div className={styles.potentialButtons}>
        <button type="button" disabled={byMoney !== null} onClick={() => setMethod("money")}>
          자금으로 도전 · {formatSalary(potentialPrice(game))} · {potentialGain(game, "money") > 0 ? `최대 OVR +${potentialGain(game, "money")}` : "상한 99 유지"} · 훈련 효율 +{Math.round(POTENTIAL_SHOP.trainingPerLevel * 100)}%
        </button>
        <button type="button" disabled={byCoupon !== null} onClick={() => setMethod("coupon")}>
          쿠폰으로 도전 · 보유 {game.coupons}장 · {potentialGain(game, "coupon") > 0 ? `최대 OVR +${potentialGain(game, "coupon")}` : "상한 99 유지"} · 훈련 효율 +{Math.round(POTENTIAL_SHOP.trainingPerLevel * 100)}%
        </button>
        <button type="button" className={styles.quiet} disabled>
          쿠폰 사기 · 준비 중
        </button>
      </div>
      <small>
        자금: {byMoney ?? "시즌마다 한 번"} · 쿠폰: {byCoupon ?? "시즌 횟수 제한 없음, 보유 수량만큼"}
      </small>
      {last && (
        <p className={last.success ? styles.potentialSuccess : styles.potentialFail}>
          지난 도전 ({METHOD_LABELS[last.method]}, {percent(last.chance)}):{" "}
          {last.success ? `성공, 최대 OVR ${last.capAfter} · 훈련 성장 효율 +${Math.round((last.levelBefore + 1) * POTENTIAL_SHOP.trainingPerLevel * 100)}%` : `실패, ${attemptCost(last)} 사용`}
        </p>
      )}

      {method && <RaiseDialog game={game} method={method} onRaise={onRaise} onClose={() => setMethod(null)} />}
    </section>
  );
}
