"use client";

import { useMemo } from "react";
import { AttributeRadar } from "@/components/AttributeRadar";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import {
  ARCHETYPE_LABELS,
  BATTING_HAND_LABELS,
  levelLabel,
  POSITION_LABELS,
  THROWING_HAND_LABELS,
} from "@/content/labels";
import { ECONOMY } from "@/content/tuning";
import {
  militaryLabel,
  currentContract,
  isHighSchool,
  type GameState,
  type PotentialMethod,
} from "@/engine";
import { specOfPlayer } from "@/lib/character/avatar";
import { formatSalary } from "@/lib/stats";
import { PotentialReveal } from "./PotentialReveal";
import { PotentialShop } from "./PotentialShop";
import tabs from "./tabs.module.css";

type Props = {
  game: GameState;
  onRaisePotential: (method: PotentialMethod) => void;
};

// 선수 탭: 능력치 육각형, 선수 정보, 잠재력 올리기
export function PlayerTab({ game, onRaisePotential }: Props) {
  const { player } = game;
  const avatar = useMemo(() => specOfPlayer(player), [player]);
  // 고교 시절에는 아직 계약이 없다
  const contract = isHighSchool(game) ? null : currentContract(game);

  return (
    <>
      <section className={styles.card}>
        <div className={tabs.playerHead}>
          <PlayerAvatar spec={avatar} background className={tabs.portrait} />
          <div className={`${styles.identity} ${tabs.playerInfo}`}>
            <h2 className={styles.playerName}>{player.name}</h2>
            <p className={styles.meta}>
              {POSITION_LABELS[player.position]} ·{" "}
              {ARCHETYPE_LABELS[player.archetype]} ·{" "}
              {contract ? levelLabel(game.level, game.teamCode) : "고교 3학년"}
            </p>
            <p className={styles.meta}>
              <TeamName code={game.teamCode} withLeague />
            </p>
          </div>
          <div className={styles.ovr}>
            <span>OVR</span>
            <strong>{game.ovr}</strong>
            <PotentialReveal potential={player.potential} cap={player.potentialCap} />
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>능력치</h2>
        <AttributeRadar player={player} />
      </section>

      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>선수 정보</h2>
        <dl className={tabs.facts}>
          <div>
            <dt>병역</dt><dd>{militaryLabel(game)}</dd>
          </div>
          <div>
            <dt>나이</dt>
            <dd>만 {game.age}세</dd>
          </div>
          <div>
            <dt>투타</dt>
            <dd>
              {THROWING_HAND_LABELS[player.throws]}
              {BATTING_HAND_LABELS[player.bats]}
            </dd>
          </div>
          <div>
            <dt>출신</dt>
            <dd>
              <TeamName code={player.school} />
            </dd>
          </div>
          {contract && (
            <>
              <div>
                <dt>연봉</dt>
                <dd>{formatSalary(game.military?.status === "sangmu" || game.military?.status === "active" ? 0 : contract.salary)}</dd>
              </div>
              <div>
                <dt>계약</dt>
                <dd>{ECONOMY.startYear + contract.endSeason - 1}년까지</dd>
              </div>
            </>
          )}
          <div>
            <dt>보유 자금</dt>
            <dd>{formatSalary(game.money)}</dd>
          </div>
        </dl>
      </section>

      <PotentialShop game={game} onRaise={onRaisePotential} />
    </>
  );
}
