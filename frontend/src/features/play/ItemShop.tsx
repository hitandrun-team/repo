import { ITEMS } from "@/content/items";
import { canBuyItem, type GameState } from "@/engine";
import { describeEffect } from "@/lib/effects";
import { formatSalary } from "@/lib/stats";
import styles from "@/components/game.module.css";
import shop from "./ItemShop.module.css";

type Props = { game: GameState; onBuy: (item: string) => void };

// 시즌 중 허브의 아이템 상점 (GAME_RULES 4.3). 경기 화면이 길어지지 않게 접어 둔다
export function ItemShop({ game, onBuy }: Props) {
  const items = ITEMS.filter((item) => !item.playerType || item.playerType === game.player.playerType);

  return (
    <details className={styles.card}>
      <summary className={shop.summary}>
        <strong>아이템 상점</strong>
        <span>보유 자금 {formatSalary(game.money)}</span>
      </summary>
      <p className={styles.hint}>
        스프링캠프와 올스타 브레이크에서 살 수 있어요. 같은 아이템은 시즌마다 한 번만 살 수 있고, 능력치 성장은 나이와 잠재력에 따라 달라져요.
      </p>
      <ul className={shop.items}>
        {items.map((item) => {
          const bought = game.season.items.includes(item.code);
          const blocked = canBuyItem(game, item) !== null;
          return (
            <li key={item.code} className={shop.item}>
              <div>
                <strong>{item.name}</strong>
                <p>{item.description}</p>
                <small>{describeEffect(item.effect, game.player)}</small>
              </div>
              <button type="button" disabled={blocked} onClick={() => onBuy(item.code)}>
                {bought ? "구매 완료" : formatSalary(item.price)}
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
