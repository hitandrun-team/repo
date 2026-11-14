import styles from "@/components/game.module.css";
import { POTENTIAL_SHOP } from "@/content/tuning";
import {
  canRaisePotential,
  potentialPrice,
  type GameState,
  type PotentialMethod,
} from "@/engine";
import { formatSalary } from "@/lib/stats";

type PotentialShopProps = {
  game: GameState;
  onRaise: (method: PotentialMethod) => void;
};

// 잠재력 올리기 (💬G32). 자금으로는 시즌마다 한 번, 쿠폰으로는 가진 만큼. 쿠폰 판매는 결제가 정해지면 연다
export function PotentialShop({ game, onRaise }: PotentialShopProps) {
  const byMoney = canRaisePotential(game, "money");
  const byCoupon = canRaisePotential(game, "coupon");
  return (
    <section className={`${styles.card} ${styles.potentialShop}`}>
      <strong>잠재력 올리기</strong>
      <div className={styles.potentialButtons}>
        <button
          type="button"
          disabled={byMoney !== null}
          onClick={() => onRaise("money")}
        >
          자금 {formatSalary(potentialPrice(game))} · 최대 +
          {POTENTIAL_SHOP.moneyAmount}
        </button>
        <button
          type="button"
          className={styles.special}
          disabled={byCoupon !== null}
          onClick={() => onRaise("coupon")}
        >
          쿠폰 쓰기 · 최대 +{POTENTIAL_SHOP.couponAmount} (보유 {game.coupons}
          장)
        </button>
        <button type="button" className={styles.quiet} disabled>
          쿠폰 사기 · 준비 중
        </button>
      </div>
      {byMoney && <small>{byMoney}</small>}
    </section>
  );
}
