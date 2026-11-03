import {
  ARCHETYPE_LABELS,
  ATTRIBUTE_LABELS,
  BATTING_HAND_LABELS,
  LEVEL_LABELS,
  PHASE_LABELS,
  POSITION_LABELS,
  STATUS_LABELS,
  THROWING_HAND_LABELS,
} from "@/content/labels";
import { findTeam } from "@/content/teams";
import { STATUS_KEYS, attributeKeys, currentContract, getAttribute, type Action, type GameState } from "@/engine";
import { formatSalary } from "@/lib/stats";
import styles from "./preview.module.css";

type Props = {
  game: GameState;
  onAct: (action: Action) => void;
};

export function PlayerPanel({ game, onAct }: Props) {
  const { player } = game;
  const active = game.careerStatus === "active" && !game.pendingDecision;
  const isHub = game.phase === "preseason" || game.phase === "allstar";
  const canTrain = active && isHub && game.trainingsLeft > 0;
  const canSpecial = active && game.phase === "allstar" && game.specialTrainingsLeft > 0;

  return (
    <section className={styles.card}>
      <div className={styles.profile}>
        <div>
          <p className={styles.overline}>
            {game.year}년 · {game.seasonNo}년 차 · {PHASE_LABELS[game.phase]}
          </p>
          <h2 className={styles.playerName}>{player.name}</h2>
          <p className={styles.meta}>
            {POSITION_LABELS[player.position]} · {ARCHETYPE_LABELS[player.archetype]} ·{" "}
            {THROWING_HAND_LABELS[player.throws]}
            {BATTING_HAND_LABELS[player.bats]} · {findTeam(player.school)?.name} 출신
          </p>
          <p className={styles.meta}>
            {findTeam(game.teamCode)?.name} ·{" "}
            <span className={game.level === "first_team" ? styles.levelFirst : styles.levelFutures}>
              {LEVEL_LABELS[game.level]}
            </span>{" "}
            · 만 {game.age}세
          </p>
        </div>
        <div className={styles.ovr}>
          <span>OVR</span>
          <strong>{game.ovr}</strong>
          <small>
            잠재력 {player.potential} · 최대 {player.potentialCap}
          </small>
        </div>
      </div>

      <h3 className={styles.sectionTitle}>능력치</h3>
      <ul className={styles.bars}>
        {attributeKeys(player).map((attribute) => {
          const value = getAttribute(player, attribute);
          return (
            <li key={attribute} className={styles.barRow}>
              <span className={styles.barLabel}>{ATTRIBUTE_LABELS[attribute]}</span>
              <span className={styles.barTrack}>
                <span className={styles.barFill} style={{ width: `${value}%` }} />
              </span>
              <span className={styles.barValue}>{value}</span>
              {isHub && (
                <span className={styles.trainButtons}>
                  <button type="button" disabled={!canTrain} onClick={() => onAct({ type: "train", attribute })}>
                    훈련
                  </button>
                  {game.phase === "allstar" && (
                    <button
                      type="button"
                      disabled={!canSpecial}
                      onClick={() => onAct({ type: "special_training", attribute })}
                    >
                      특별
                    </button>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <h3 className={styles.sectionTitle}>상태</h3>
      <ul className={styles.statusGrid}>
        {STATUS_KEYS.map((key) => (
          <li key={key}>
            <span>{STATUS_LABELS[key]}</span>
            <strong>{Math.round(game.status[key])}</strong>
          </li>
        ))}
      </ul>

      <p className={styles.money}>
        보유 자금 {formatSalary(game.money)} · 올해 연봉 {formatSalary(currentContract(game).salary)}
      </p>
    </section>
  );
}
