"use client";

import { EmptyCareer } from "@/components/EmptyCareer";
import { useGame } from "@/store/GameProvider";
import { ItemShop } from "./ItemShop";
import { PhaseActions } from "./PhaseActions";
import { PhaseSummary } from "./PhaseSummary";
import { PhaseTimeline } from "./PhaseTimeline";
import { PlaybackModal } from "./PlaybackModal";
import { PlayerPanel } from "./PlayerPanel";
import { SeasonSummaryModal } from "./SeasonSummaryModal";

export function PlayScreen() {
  const { store, dispatch } = useGame();
  const { game } = store;

  if (!store.ready) return null;
  if (!game) return <EmptyCareer />;

  return (
    <>
      <PhaseTimeline game={game} />
      <PhaseSummary game={game} onOpenSummary={() => dispatch({ type: "summary_open" })} />
      <PlayerPanel game={game} changeFrom={store.changeFrom} onAct={(action) => dispatch({ type: "act", action })} />
      {(game.phase === "preseason" || game.phase === "allstar") && game.careerStatus === "active" && (
        <ItemShop game={game} onBuy={(item) => dispatch({ type: "act", action: { type: "buy_item", item } })} />
      )}
      <PhaseActions
        game={game}
        onAct={(action) => dispatch({ type: "act", action })}
        onAuto={(stopAt) => dispatch({ type: "auto", stopAt })}
      />
      {store.playback && (
        <PlaybackModal
          game={game}
          playback={store.playback}
          onChoose={(option) => dispatch({ type: "act", action: { type: "event_choice", option } })}
          onClose={() => dispatch({ type: "playback_end" })}
        />
      )}
      {store.seasonSummary && <SeasonSummaryModal game={game} onClose={() => dispatch({ type: "summary_close" })} />}
    </>
  );
}
