import { useMemo } from "react";
import {
  ARCHETYPE_LABELS,
  ATTRIBUTE_LABELS,
  BATTING_HAND_LABELS,
  levelLabel,
  PHASE_LABELS,
  POSITION_LABELS,
  STATUS_LABELS,
  THROWING_HAND_LABELS,
} from "@/content/labels";
import { schoolPhaseLabel } from "@/content/highSchool";
import { findInjuryName, isSeasonOut } from "@/content/injuries";
import {
  FATIGUE_PENALTY_FROM,
  STATUS_KEYS,
  attributeKeys,
  currentContract,
  focusAttributes,
  getAttribute,
  isHighSchool,
  statusEffects,
  trainingOutlook,
  type Attribute,
  type GameState,
} from "@/engine";
import { BUST_CROP, PlayerAvatar } from "@/components/PlayerAvatar";
import { TeamName } from "@/components/TeamName";
import { specOfPlayer } from "@/lib/character/avatar";
import { formatSalary } from "@/lib/stats";
import { TRAINING } from "@/content/tuning";
import styles from "@/components/game.module.css";
import { formMark, formTone } from "./formText";
import { PotentialReveal } from "./PotentialReveal";
import story from "./story.module.css";
import { calculateOvr } from "@/engine/player/attributes";
import { changedPlan, plannedCount, type TrainingPlan } from "./trainingPlan";

// 테스트 피드백(2026-11-18): ★과 특별 훈련권의 뜻을 몰랐다. 숫자는 나이·한계 배율을 곱하기 전 기본값이다
const gain = (efficiency: number) => Math.round(TRAINING.gain * efficiency * 10) / 10;

function TrainingHelp() {
  return (
    <details className={styles.hint}>
      <summary>★ 표시와 훈련 안내</summary>
      <p>
        <strong>★</strong>은 이 선수 유형의 주력 능력치예요. 일반 훈련 1번에 ★ 능력치는 약 {gain(TRAINING.primaryEfficiency)}·
        {gain(TRAINING.secondaryEfficiency)}, 나머지는 약 {gain(TRAINING.otherEfficiency)} 올라요. 일반 훈련은 스프링캠프와 올스타
        브레이크에 {TRAINING.perHub}번씩 있어요.
      </p>
      <p>
        <strong>특별 훈련권</strong>은 올스타 브레이크에 {TRAINING.specialAtAllstar}장 더 받는 훈련 기회예요. ★과 상관없이 어떤 능력치든 약{" "}
        {TRAINING.specialGain} 올라서, ★이 없는 약한 능력치를 메우기 좋아요(내구성은 덜 올라요).
      </p>
      <p>나이가 들거나 잠재력 최대치에 가까워지면 덜 오르고, 그때는 &lsquo;한계&rsquo; 표시가 붙어요.</p>
    </details>
  );
}

type Props = {
  game: GameState;
  changeFrom: GameState["player"]["attributes"] | null;
  plan: TrainingPlan;
  onPlanChange: (plan: TrainingPlan) => void;
};

type TrainKeyProps = { label: string; special?: boolean; value: number; canAdd: boolean; onChange: (change: number) => void };

// 훈련 키: 누르면 쑥 들어가는 버튼. 누를 때마다 이 능력치에 훈련 1회를 담고, 담은 횟수가 ×2처럼 붙는다.
// 훈련권을 다 쓰면 담은 키는 눌린 채로 남는다. 잘못 담았으면 옆의 − 로 하나씩 뺀다
function TrainKey({ label, special = false, value, canAdd, onChange }: TrainKeyProps) {
  const classes = [styles.trainKey, special ? styles.trainKeySpecial : "", value > 0 ? styles.trainKeyPlanned : ""].join(" ");
  return (
    <span className={styles.trainKeyGroup}>
      {value > 0 && (
        <button type="button" className={styles.trainUndo} aria-label={`${label} 하나 빼기`} onClick={() => onChange(-1)}>
          −
        </button>
      )}
      <button type="button" className={classes} disabled={!canAdd} aria-label={`${label} 담기 (지금 ${value}회)`} onClick={() => onChange(1)}>
        {label}
        {value > 0 && (
          <span key={value} className={styles.trainCount}>
            ×{value}
          </span>
        )}
      </button>
    </span>
  );
}

// 상승 ▲(빨강)·하락 ▼(파랑). 색만으로 구분하지 않도록 기호와 숫자를 함께 쓴다
function Change({ amount }: { amount: number }) {
  if (amount === 0) return <span className={styles.change} />;
  const up = amount > 0;
  return (
    <span className={`${styles.change} ${up ? styles.up : styles.down}`} aria-label={`${up ? "상승" : "하락"} ${Math.abs(amount)}`}>
      {up ? "▲" : "▼"}
      {Math.abs(amount)}
    </span>
  );
}

type TrainingResultProps = { game: GameState; previous: Record<Attribute, number> };

// 직전에 바뀐 능력치와 OVR. 덜 오르거나 막힌 능력치는 이유를 함께 적는다 (나이·잠재력 한계)
function TrainingResult({ game, previous }: TrainingResultProps) {
  const { player } = game;
  const changed = attributeKeys(player).filter((attribute) => getAttribute(player, attribute) !== previous[attribute]);
  if (changed.length === 0) return null;
  const ovrBefore = calculateOvr({ ...player, attributes: previous } as typeof player);
  const outlooks = attributeKeys(player).map((attribute) => [attribute, trainingOutlook(player, attribute, game.age)] as const);
  const blocked = outlooks.some(([, outlook]) => outlook === "blocked");
  const slow = outlooks.filter(([, outlook]) => outlook === "slow").map(([attribute]) => ATTRIBUTE_LABELS[attribute]);
  const reason = blocked
    ? `OVR이 잠재력 최대치에 닿아서 훈련해도 더 오르지 않아요`
    : slow.length > 0
      ? `${slow.join("·")}: 나이에 비해 한계선에 가까워 덜 올라요`
      : "";
  return (
    <div className={story.trained} aria-live="polite">
      <strong>
        직전 변화 · OVR {ovrBefore} → {game.ovr}
      </strong>
      <span>{changed.map((attribute) => `${ATTRIBUTE_LABELS[attribute]} ${previous[attribute]}→${getAttribute(player, attribute)}`).join(" · ")}</span>
      {reason && <small>{reason}</small>}
    </div>
  );
}

export function PlayerPanel({ game, changeFrom, plan, onPlanChange }: Props) {
  const { player } = game;
  const active = game.careerStatus === "active" && !game.pendingDecision;
  const isHub = game.phase === "preseason" || game.phase === "allstar";
  const canTrain = active && isHub && plannedCount(plan, "normal") < game.trainingsLeft;
  const canSpecial = active && game.phase === "allstar" && plannedCount(plan, "special") < game.specialTrainingsLeft;
  // 가을야구 배지는 진출이 확정된 시즌 결산 화면에서만 붙인다
  const postseasonConfirmed = game.phase === "wrap_up" && game.season.postseason;
  const previous = changeFrom as Record<Attribute, number> | null;
  const avatar = useMemo(() => specOfPlayer(player), [player]);
  const focus = focusAttributes(player);
  const school = isHighSchool(game);
  const effects = statusEffects(game.status);

  return (
    <section className={styles.card}>
      <div className={styles.profile}>
        <PlayerAvatar spec={avatar} crop={BUST_CROP} className={styles.bust} />
        <div className={styles.identity}>
          <p className={styles.overline}>
            {school ? `${game.year}년 · 고3 · ${schoolPhaseLabel(game.phase, game.player.school)}` : `${game.year}년 · ${game.seasonNo}년 차 · ${PHASE_LABELS[game.phase]}`}
          </p>
          <h2 className={styles.playerName}>{player.name}</h2>
          <p className={styles.meta}>
            {POSITION_LABELS[player.position]} · {ARCHETYPE_LABELS[player.archetype]} ·{" "}
            {THROWING_HAND_LABELS[player.throws]}
            {BATTING_HAND_LABELS[player.bats]}
            {!school && (
              <>
                {" "}
                · <TeamName code={player.school} /> 출신
              </>
            )}
          </p>
          <p className={styles.meta}>
            <TeamName code={game.teamCode} withLeague level={school ? undefined : game.level} /> · 만 {game.age}세
            {!school && <> · 연봉 {formatSalary(currentContract(game).salary)}</>}
          </p>
          <div className={styles.badges}>
            <span className={game.level === "first_team" && !school ? styles.badgeFirst : styles.badgeFutures}>
              {school ? "고교 3학년" : levelLabel(game.level, game.teamCode)}
            </span>
            {postseasonConfirmed && <span className={styles.badgeSpecial}>가을야구</span>}
            {game.injury && (
              <span className={styles.badgeInjury}>
                {findInjuryName(game.injury.code)} · {game.injury.gamesLeft}경기 남음
              </span>
            )}
          </div>
        </div>
        <div className={styles.ovr}>
          <span>OVR</span>
          <strong>{game.ovr}</strong>
          <PotentialReveal potential={player.potential} cap={player.potentialCap} />
        </div>
      </div>

      <h3 className={styles.sectionTitle}>능력치</h3>
      <TrainingHelp />
      <ul className={styles.bars}>
        {attributeKeys(player).map((attribute) => {
          const value = getAttribute(player, attribute);
          return (
            <li key={attribute} className={`${styles.barRow} ${isHub && (plan[attribute]?.normal ?? 0) + (plan[attribute]?.special ?? 0) > 0 ? styles.barRowPlanned : ""}`}>
              <span className={styles.barLabel}>
                {ATTRIBUTE_LABELS[attribute]}
                {focus.includes(attribute) && (
                  <span className={styles.star} role="img" aria-label="훈련 효율이 높은 능력치" title="훈련 효율이 높은 능력치">
                    ★
                  </span>
                )}
              </span>
              <span className={styles.barTrack}>
                <span className={styles.barFill} style={{ width: `${value}%` }} />
              </span>
              <span className={styles.barValue}>{value}</span>
              <Change amount={previous ? value - previous[attribute] : 0} />
              {isHub && (
                <span className={styles.trainButtons}>
                  {active && trainingOutlook(player, attribute, game.age) !== "normal" && (
                    <span className={styles.slowTag} title="훈련해도 잘 오르지 않아요">
                      한계
                    </span>
                  )}
                  <TrainKey
                    label="훈련"
                    value={plan[attribute]?.normal ?? 0}
                    canAdd={canTrain}
                    onChange={(change) => onPlanChange(changedPlan(plan, attribute, "normal", change))}
                  />
                  {game.phase === "allstar" && (
                    <TrainKey
                      label="특별"
                      special
                      value={plan[attribute]?.special ?? 0}
                      canAdd={canSpecial}
                      onChange={(change) => onPlanChange(changedPlan(plan, attribute, "special", change))}
                    />
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {previous && !school && <TrainingResult game={game} previous={previous} />}

      <h3 className={styles.sectionTitle}>상태</h3>
      <ul className={styles.statusGrid}>
        {STATUS_KEYS.map((key) => {
          // 피로도는 클수록 나쁜 지표다. 이 값을 넘으면 경기력이 떨어지고 부상 확률도 빠르게 오른다
          const tired = key === "fatigue" && game.status.fatigue > FATIGUE_PENALTY_FROM;
          // 컨디션·사기·체력·피로가 경기력(모든 능력치)에 더하는 값. 인기는 경기력과 상관없다
          const effect = key === "popularity" ? 0 : effects[key];
          const mark = formMark(effect);
          return (
            <li key={key} className={tired ? styles.statusWarn : undefined}>
              <span>{STATUS_LABELS[key]}</span>
              <strong>{Math.round(game.status[key])}</strong>
              {mark && <small className={tired ? undefined : styles[formTone(effect)]}>{mark}</small>}
              {tired && <small>부상 위험</small>}
            </li>
          );
        })}
      </ul>


      {game.season.injuries.length > 0 && (
        <ul className={styles.injuries} aria-label="이번 시즌 부상">
          {game.season.injuries.map((injury) => (
            <li key={injury.gameNumber}>
              <strong>{findInjuryName(injury.code)}</strong>
              <span>
                {injury.gameNumber}번째 경기 · {isSeasonOut(injury) && "시즌 아웃 · "}
                {injury.games}경기 결장
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className={styles.money}>보유 자금 {formatSalary(game.money)}</p>
    </section>
  );
}
