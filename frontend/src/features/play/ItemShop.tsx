import { ITEM_LINES, findItem, type ItemLine } from "@/content/items";
import { canBuyItem, type GameState } from "@/engine";
import { describeEffect } from "@/lib/effects";
import { formatSalary } from "@/lib/stats";
import styles from "@/components/game.module.css";
import shop from "./ItemShop.module.css";

type Props = { game: GameState; onBuy: (item: string) => void };

const CATEGORIES: { key: ItemLine["category"]; title: string; hint: string }[] = [
  { key: "attribute", title: "능력치", hint: "영구히 오르고, 잠재력 한계는 넘지 않아요." },
  { key: "status", title: "컨디션·사기", hint: "그 시즌이 끝날 때까지 가요. 일찍 살수록 오래 써요." },
  { key: "training", title: "훈련", hint: "" },
];

function Line({ line, game, onBuy }: { line: ItemLine } & Props) {
  return (
    <li className={shop.line}>
      <div>
        <strong>{line.name}</strong>
        <p>{line.description}</p>
      </div>
      <div className={shop.tiers}>
        {line.items.map((item) => {
          const problem = canBuyItem(game, item);
          const bought = game.season.items.includes(item.code);
          return (
            <button
              key={item.code}
              type="button"
              className={bought ? styles.special : undefined}
              disabled={problem !== null}
              title={problem ?? undefined}
              onClick={() => onBuy(item.code)}
            >
              <span>{describeEffect(item.effect, game.player)}</span>
              <small>{bought ? "구매 완료" : formatSalary(item.price)}</small>
            </button>
          );
        })}
      </div>
    </li>
  );
}

// 시즌 중 허브의 아이템 상점 (GAME_RULES 4.3). 경기 화면이 길어지지 않게 접어 둔다
export function ItemShop({ game, onBuy }: Props) {
  const lines = ITEM_LINES.filter((line) => !line.playerType || line.playerType === game.player.playerType);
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
      <p className={styles.hint}>스프링캠프와 올스타 브레이크에서 시즌에 하나만 살 수 있어요. 비쌀수록 효과가 커요.</p>
      {CATEGORIES.map((category) => (
        <section key={category.key} className={shop.category}>
          <h4>
            {category.title}
            {category.hint && <small>{category.hint}</small>}
          </h4>
          <ul className={shop.lines}>
            {lines
              .filter((line) => line.category === category.key)
              .map((line) => (
                <Line key={line.code} line={line} game={game} onBuy={onBuy} />
              ))}
          </ul>
        </section>
      ))}
    </details>
  );
}
