import { LEAGUE_LABELS, findTeam, leagueOf } from "@/content/teams";
import type { Action, GameState } from "@/engine";
import styles from "@/components/game.module.css";
import { formatSalary } from "@/lib/stats";

type Props = {
  game: GameState;
  onAct: (action: Action) => void;
};

// 시즌 결산에 온 이적 제안. 어느 쪽도 부추기지 않도록 입단과 잔류를 같은 강도의 버튼으로 둔다
export function TransferOffers({ game, onAct }: Props) {
  const offers = game.transferOffers;
  const returning = offers.every((offer) => leagueOf(offer.teamCode) === "KBO");

  return (
    <section className={styles.decision}>
      <strong>{returning ? "국내 복귀 제안" : "해외 구단 제안"}</strong>
      <p>
        {returning
          ? "국내 구단이 돌아오라고 제안했어요. 고르지 않으면 지금 구단에 남아요."
          : "해외 구단이 입단을 제안했어요. 리그 수준이 높을수록 상대가 강하고 연봉이 커요."}
      </p>
      <ul className={styles.offers}>
        {offers.map((offer, index) => (
          <li key={offer.teamCode}>
            <div>
              <span className={styles.offerName}>{findTeam(offer.teamCode)?.name}</span>
              <small>
                {LEAGUE_LABELS[leagueOf(offer.teamCode)]} · {offer.years}년 · 연봉 {formatSalary(offer.salary)}
              </small>
            </div>
            <button type="button" onClick={() => onAct({ type: "transfer_decision", offer: index })}>
              입단
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.actions}>
        <button type="button" onClick={() => onAct({ type: "transfer_decision", offer: null })}>
          지금 구단에 남는다
        </button>
      </div>
    </section>
  );
}
