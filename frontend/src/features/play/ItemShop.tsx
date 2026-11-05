import Image from "next/image";
import { findItem } from "@/content/items";
import { canBuyItem, shopStock, type GameState } from "@/engine";
import { formatSalary } from "@/lib/stats";
import styles from "@/components/game.module.css";
import shop from "./ItemShop.module.css";

type Props = { game: GameState; onBuy: (item: string) => void };

// 시즌 중 허브의 아이템 상점 (GAME_RULES 4.3). 무작위로 몇 개만 뜨고, 효과 수치는 일부러 보여 주지 않는다
export function ItemShop({ game, onBuy }: Props) {
  const stock = shopStock(game);
  const bought = game.season.items.flatMap((code) => findItem(code)?.name ?? []);

  return (
    <details className={styles.card}>
      <summary className={shop.summary}>
        <strong>아이템 상점</strong>
        <span>
          {bought.length > 0 ? `구매 완료: ${bought.join(", ")}` : "이번 시즌 1개 구매 가능"} · 보유 자금{" "}
          {formatSalary(game.money)}
        </span>
      </summary>
      <p className={styles.hint}>시즌에 하나만 살 수 있어요. 올스타 브레이크에는 다른 물건이 들어와요.</p>
      <ul className={shop.items}>
        {stock.map((item) => {
          const problem = canBuyItem(game, item);
          const isBought = game.season.items.includes(item.code);
          return (
            <li key={item.code} className={shop.item}>
              <Image src={`/items/${item.code}.png`} alt="" width={64} height={64} unoptimized className={shop.art} />
              <div className={shop.text}>
                <strong>{item.name}</strong>
                <p>{item.description}</p>
                {problem && bought.length === 0 && <small>{problem}</small>}
              </div>
              <button
                type="button"
                className={isBought ? styles.special : undefined}
                disabled={problem !== null}
                onClick={() => onBuy(item.code)}
              >
                {isBought ? "구매 완료" : formatSalary(item.price)}
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
