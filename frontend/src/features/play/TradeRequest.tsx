"use client";

import { useRef } from "react";
import styles from "@/components/game.module.css";
import { TeamName } from "@/components/TeamName";
import { LEAGUE_LABELS, leagueOf } from "@/content/teams";
import { canRequestTrade, currentContract, nextTeam, type Action, type GameState } from "@/engine";
import { formatSalary } from "@/lib/stats";

export function TradeRequest({ game, onAct }: { game: GameState; onAct: (action: Action) => void }) {
  const locked = useRef(false);
  if (game.careerStatus !== "active" || game.seasonNo === 0 || game.phase !== "wrap_up" || game.contracts.length === 0) return null;
  const contract = currentContract(game);
  const available = canRequestTrade(game);
  const target = nextTeam(game);
  return <section className={styles.card}>
    <h2 className={styles.sectionTitle}>계약과 이적</h2>
    <p>계약이 끝나는 시즌에 FA 제안을 받아요. 그전에는 같은 리그 안에서 트레이드를 요청할 수 있어요.</p>
    {game.season.tradeRequested ? target ? <p className={styles.hint}>트레이드가 성사됐어요. 다음 시즌부터 <TeamName code={target} />에서 남은 계약을 이어가요.</p> : <p className={styles.hint}>이번 시즌 트레이드를 요청했어요. 협의가 성사되지 않거나 제안을 사양하면 현 구단에서 계약을 이어가요.</p> : available ? <>
      <p className={styles.hint}>{LEAGUE_LABELS[leagueOf(game.teamCode)]} 구단에 한 번 요청해요. 성사되면 다음 시즌부터 합류하고, 남은 {contract.endSeason - game.seasonNo}년과 연봉 {formatSalary(contract.salary)}은 유지돼요. 요청이 받아들여지지 않을 수도 있어요.</p>
      <button type="button" onClick={() => {
        if (locked.current) return;
        locked.current = true;
        onAct({ type: "request_trade" });
      }}>같은 리그에 트레이드 요청하기</button>
    </> : <p className={styles.hint}>{contract.endSeason <= game.seasonNo ? "이번 계약이 끝나 FA·재계약 제안을 확인할 수 있어요." : "이미 다음 시즌 계약을 정했거나 답할 결정이 있어요."}</p>}
  </section>;
}
