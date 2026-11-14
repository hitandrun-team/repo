"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/components/game.module.css";
import { POTENTIAL_SHOP } from "@/content/tuning";
import {
  POTENTIAL_MAX_LEVEL,
  canRaisePotential,
  potentialChance,
  potentialGain,
  potentialPrice,
  type GameState,
  type PotentialMethod,
} from "@/engine";
import { formatSalary } from "@/lib/stats";
import modal from "./modal.module.css";

// 도전 직전의 상태. 도전 기록이 늘면 결과를 비교해 성공·실패를 보여 준다
type Attempt = { level: number; cap: number; tries: number; price: number };

const percent = (value: number) => `${Math.round(value * 100)}%`;

type ConfirmProps = { game: GameState; onConfirm: () => void; onClose: () => void };

// 자금 강화 확인. 실패해도 비용과 시즌 기회가 쓰인다는 점을 먼저 알린다. 처음 초점은 "그만두기"에 둔다
function ConfirmDialog({ game, onConfirm, onClose }: ConfirmProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  // 같은 순간 여러 번 눌러도 한 번만 보낸다. 상태는 다음 그리기 전까지 바뀌지 않아서 ref로 막는다
  const sent = useRef(false);
  const level = game.potentialLevel;
  const cap = game.player.potentialCap;
  const gain = potentialGain(game, "money");

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  function confirm() {
    if (sent.current) return;
    sent.current = true;
    onConfirm();
    dialog.current?.close();
  }

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onClose} aria-labelledby="potential-confirm-title">
      <span className={modal.resultGood}>자금 강화</span>
      <h3 id="potential-confirm-title">
        {level}단계 → {level + 1}단계 도전
      </h3>
      <dl className={styles.potentialFacts}>
        <div>
          <dt>성공 확률</dt>
          <dd>{percent(potentialChance(game))}</dd>
        </div>
        <div>
          <dt>성공하면 잠재력 최대</dt>
          <dd>
            {cap} → {cap + gain} (+{gain})
          </dd>
        </div>
        <div>
          <dt>비용</dt>
          <dd>{formatSalary(potentialPrice(game))}</dd>
        </div>
      </dl>
      <p>실패해도 비용과 이번 시즌 도전 기회는 사라지고, 단계와 잠재력은 그대로예요. 잠재력은 훈련으로 오를 수 있는 한계라서 지금 OVR이 바로 오르지는 않아요.</p>
      <div className={styles.actions}>
        <button type="button" autoFocus onClick={() => dialog.current?.close()}>
          그만두기
        </button>
        <button type="button" className={styles.primary} onClick={confirm}>
          도전하기
        </button>
      </div>
    </dialog>
  );
}

type Props = { game: GameState; onRaise: (method: PotentialMethod) => void };

// 잠재력 올리기 (💬G32). 자금 강화는 시즌마다 한 번, 확률형 5단계. 잠재력 쿠폰은 단계와 따로 가진 만큼 쓴다
export function PotentialShop({ game, onRaise }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const byMoney = canRaisePotential(game, "money");
  const byCoupon = canRaisePotential(game, "coupon");
  const level = game.potentialLevel;
  const cap = game.player.potentialCap;
  const done = attempt !== null && game.potentialTries.length > attempt.tries;
  const pending = attempt !== null && !done;
  const success = done && game.potentialLevel > attempt.level;

  function start() {
    setAttempt({ level, cap, tries: game.potentialTries.length, price: potentialPrice(game) });
    onRaise("money");
  }

  return (
    <section className={`${styles.card} ${styles.potentialShop}`}>
      <h2 className={styles.sectionTitle}>잠재력 올리기</h2>
      <p className={styles.hint}>잠재력은 훈련으로 오를 수 있는 OVR 한계예요. 올려도 지금 OVR이 바로 오르지는 않아요.</p>

      <div className={styles.potentialRow}>
        <strong>자금 강화</strong>
        <span className={styles.potentialStages} aria-label={`${POTENTIAL_MAX_LEVEL}단계 중 ${level}단계`}>
          {Array.from({ length: POTENTIAL_MAX_LEVEL }, (_, index) => (
            <i key={index} className={index < level ? styles.potentialStageDone : undefined} />
          ))}
        </span>
        <span>
          {level}/{POTENTIAL_MAX_LEVEL}단계
        </span>
      </div>
      {level < POTENTIAL_MAX_LEVEL && (
        <p className={styles.potentialNext}>
          다음 {level + 1}단계 · 성공 {percent(potentialChance(game))} · 잠재력 최대 {cap} → {cap + potentialGain(game, "money")} ·{" "}
          {formatSalary(potentialPrice(game))}
        </p>
      )}
      <div className={styles.potentialButtons}>
        <button type="button" disabled={byMoney !== null || pending} onClick={() => setConfirming(true)}>
          도전하기
        </button>
      </div>
      {byMoney && !done && <small>{byMoney}</small>}
      {done && (
        <p className={success ? styles.potentialSuccess : styles.potentialFail} role="status">
          {success
            ? `성공: ${attempt.level}단계 → ${game.potentialLevel}단계, 잠재력 최대 ${attempt.cap} → ${cap}`
            : `실패: ${attempt.level}단계 그대로, 잠재력 최대 ${cap}. 비용 ${formatSalary(attempt.price)}과 이번 시즌 기회를 썼어요`}
        </p>
      )}

      <div className={`${styles.potentialRow} ${styles.potentialCoupon}`}>
        <strong>잠재력 쿠폰</strong>
        <span>보유 {game.coupons}장 · 쓰면 바로 +{POTENTIAL_SHOP.couponAmount}, 강화 단계와 따로예요</span>
      </div>
      <div className={styles.potentialButtons}>
        <button type="button" disabled={byCoupon !== null} onClick={() => onRaise("coupon")}>
          쿠폰 쓰기
        </button>
        <button type="button" className={styles.quiet} disabled>
          쿠폰 사기 · 준비 중
        </button>
      </div>

      {confirming && <ConfirmDialog game={game} onConfirm={start} onClose={() => setConfirming(false)} />}
    </section>
  );
}
