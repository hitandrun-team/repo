"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { findTeam } from "@/content/teams";
import type { GameState } from "@/engine";
import { specOfPlayer } from "@/lib/character/avatar";
import { CARD_TIER_LABELS, careerCardData, type CareerCardData } from "@/lib/careerCard";
import { canShareCardImage, downloadCardImage, shareCardImage } from "./cardImage";
import css from "./careerCard.module.css";

type SaveState = { status: "idle" | "working" | "saved" | "failed"; text: string };
const subscribe = () => () => {};

export function CareerCardBody({ data, player }: { data: CareerCardData; player: GameState["player"] }) {
  return (
    <article className={`${css.card} ${css[data.tier]}`} aria-label={`${data.name} 커리어 카드`}>
      <div className={css.inner}>
        <header className={css.top}>
          <span className={css.tier}>{CARD_TIER_LABELS[data.tier]}</span>
          <span>{data.years}</span>
        </header>

        <div className={css.portrait}>
          <PlayerAvatar spec={specOfPlayer(player)} background className={css.avatar} />
        </div>

        <div className={css.identity}>
          <h2 className={css.name}>{data.name}</h2>
          <p className={css.role}>{data.role}</p>
          {data.after && <p className={css.role}>{data.after}</p>}
        </div>

        <ul className={css.teams} aria-label="뛴 구단">
          {data.teams.map((code) => (
            <li key={code} title={findTeam(code)?.name}>
              <Image src={`/teams/${code}.png`} alt={findTeam(code)?.name ?? code} width={24} height={24} unoptimized />
            </li>
          ))}
        </ul>

        <dl className={css.stats}>
          {data.stats.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <ul className={css.badges}>
          {data.badges.map((badge) => (
            <li key={badge}>{badge}</li>
          ))}
        </ul>
        {data.headline && <p className={css.headline}>{data.headline.split(" · ").map((award) => <span key={award}>{award}</span>)}</p>}
        <p className={css.earnings}>{data.earnings}</p>
      </div>
    </article>
  );
}

// 은퇴한 선수를 한 장의 카드로 정리한다. 처음 볼 때 카드가 돌며 들어오고 빛이 한 번 지나간다.
// 카드 아래 버튼으로 같은 내용을 PNG 이미지로 저장하거나 공유할 수 있다 (FE.md 4.1 /career)
export function CareerCard({ game }: { game: GameState }) {
  const [save, setSave] = useState<SaveState>({ status: "idle", text: "" });
  const canShare = useSyncExternalStore(subscribe, canShareCardImage, () => false);
  const data = careerCardData(game);
  if (!data) return null;
  const { player } = game;

  async function run(action: (game: GameState) => Promise<void>, done: string) {
    setSave({ status: "working", text: "이미지를 만들고 있어요…" });
    try {
      await action(game);
      setSave({ status: "saved", text: done });
    } catch (error) {
      // 공유 창을 닫은 것은 실패가 아니다
      if (error instanceof DOMException && error.name === "AbortError") setSave({ status: "idle", text: "" });
      else setSave({ status: "failed", text: "이미지를 만들지 못했어요. 잠시 뒤에 다시 해 주세요." });
    }
  }

  return (
    <div className={css.stage}>
      <CareerCardBody data={data} player={player} />

      <div className={css.saveRow}>
        <button type="button" disabled={save.status === "working"} onClick={() => run(downloadCardImage, "카드 이미지를 저장했어요.")}>
          카드 이미지 저장
        </button>
        {canShare && (
          <button type="button" disabled={save.status === "working"} onClick={() => run(shareCardImage, "")}>
            공유
          </button>
        )}
      </div>
      <p className={css.saveNote} role="status" aria-live="polite">
        {save.text}
      </p>
    </div>
  );
}
