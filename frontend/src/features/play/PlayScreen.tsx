"use client";

import { useState } from "react";
import { EmptyCareer } from "@/components/EmptyCareer";
import { useGame } from "@/store/GameProvider";
import { BottomTabs, type PlayTab } from "./BottomTabs";
import { ItemShop } from "./ItemShop";
import { PhaseActions } from "./PhaseActions";
import { PhaseSummary } from "./PhaseSummary";
import { PhaseTimeline } from "./PhaseTimeline";
import { PlaybackModal } from "./PlaybackModal";
import { PlayerPanel } from "./PlayerPanel";
import { PlayerTab } from "./PlayerTab";
import { RecordsTab } from "./RecordsTab";
import { SeasonSummaryModal } from "./SeasonSummaryModal";
import { SeasonTab } from "./SeasonTab";
import { TransferOffers } from "./TransferOffers";
import tabs from "./tabs.module.css";

export function PlayScreen() {
  const { store, dispatch } = useGame();
  const { game } = store;
  const [tab, setTab] = useState<PlayTab>("home");

  if (!store.ready) return null;
  if (!game) return <EmptyCareer />;

  return (
    <div className={tabs.shell}>
      {tab === "home" && (
        <>
          <PhaseTimeline game={game} />
          <PhaseSummary game={game} onOpenSummary={() => dispatch({ type: "summary_open" })} />
          {(game.phase === "preseason" || game.phase === "allstar") && game.careerStatus === "active" && (
            <ItemShop game={game} onBuy={(item) => dispatch({ type: "act", action: { type: "buy_item", item } })} />
          )}
          <PlayerPanel game={game} changeFrom={store.changeFrom} onAct={(action) => dispatch({ type: "act", action })} />
          <PhaseActions
            game={game}
            onAct={(action) => dispatch({ type: "act", action })}
            onAuto={(stopAt) => dispatch({ type: "auto", stopAt })}
          />
        </>
      )}
      {tab === "season" && <SeasonTab game={game} />}
      {tab === "player" && <PlayerTab game={game} />}
      {tab === "records" && <RecordsTab game={game} />}
      <BottomTabs current={tab} onSelect={setTab} />
      {store.playback && (
        <PlaybackModal
          game={game}
          playback={store.playback}
          onChoose={(option) => dispatch({ type: "act", action: { type: "event_choice", option } })}
          onClose={() => dispatch({ type: "playback_end" })}
        />
      )}
      {store.seasonSummary && <SeasonSummaryModal game={game} onClose={() => dispatch({ type: "summary_close" })} />}
      {/* 제안은 시즌 결산을 닫은 뒤에 뜬다 */}
      {game.pendingDecision === "transfer" && !store.playback && !store.seasonSummary && (
        <TransferOffers
          game={game}
          onAct={(action) => dispatch({ type: "act", action })}
          onOpenSummary={() => dispatch({ type: "summary_open" })}
        />
      )}
    </div>
  );
}
