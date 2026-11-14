"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { findItem } from "@/content/items";
import { canBuyItem, itemPrice, priceMultiplier, shopStock, type GameState } from "@/engine";
import { formatSalary } from "@/lib/stats";
import styles from "@/components/game.module.css";
import shop from "./ItemShop.module.css";
import modal from "./modal.module.css";

type Props = { game: GameState; onBuy: (item: string) => void; onOpen?: () => void };

function statusText(game: GameState, bought: string[]): string {
  const state = bought.length > 0 ? `구매 완료: ${bought.join(", ")}` : "이번 시즌 1개 구매 가능";
  return `${state} · 보유 자금 ${formatSalary(game.money)}`;
}

type DialogProps = Props & { bought: string[]; onClose: () => void };

// 상점 팝업. 무작위로 몇 개만 뜨고, 효과 수치는 일부러 보여 주지 않는다
function ShopDialog({ game, bought, onBuy, onClose }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stock = shopStock(game);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={modal.dialog} onClose={onClose} aria-labelledby="shop-title">
      <div className={shop.dialogHead}>
        <Image src="/ui/shop.png" alt="" width={48} height={48} unoptimized loading="eager" className={shop.emblem} />
        <div className={shop.entryText}>
          <h2 id="shop-title" className={modal.title}>
            아이템 상점
          </h2>
          <span>{statusText(game, bought)}</span>
        </div>
      </div>
      <p className={styles.hint}>
        시즌에 하나만 살 수 있어요. 올스타 브레이크에는 다른 물건이 들어와요.
        {priceMultiplier(game) > 1 && " 연봉이 오른 만큼 가격도 올랐어요."}
      </p>
      <ul className={shop.items}>
        {stock.map((item) => {
          const problem = canBuyItem(game, item);
          const isBought = game.season.items.includes(item.code);
          return (
            <li key={item.code} className={shop.item}>
              <Image src={`/items/${item.code}.png`} alt="" width={64} height={64} unoptimized loading="eager" className={shop.art} />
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
                {isBought ? "구매 완료" : formatSalary(itemPrice(game, item))}
              </button>
            </li>
          );
        })}
      </ul>
      <div className={styles.actions}>
        <button type="button" autoFocus onClick={() => dialog.current?.close()}>
          닫기
        </button>
      </div>
    </dialog>
  );
}

// 홈 화면의 상점 입구 (GAME_RULES 4.3). 누르면 상점 팝업이 뜬다
export function ItemShop({ game, onBuy, onOpen }: Props) {
  const [open, setOpen] = useState(false);
  const bought = game.season.items.flatMap((code) => findItem(code)?.name ?? []);

  return (
    <section id="item-shop" className={`${styles.card} ${shop.entry}`}>
      <Image src="/ui/shop.png" alt="" width={48} height={48} unoptimized loading="eager" className={shop.emblem} />
      <div className={shop.entryText}>
        <strong>아이템 상점</strong>
        <span>{statusText(game, bought)}</span>
      </div>
      <button type="button" onClick={() => { onOpen?.(); setOpen(true); }}>
        상점 열기
      </button>
      {open && <ShopDialog game={game} bought={bought} onBuy={onBuy} onClose={() => setOpen(false)} />}
    </section>
  );
}
