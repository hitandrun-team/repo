"use client";

import { EmptyCareer } from "@/components/EmptyCareer";
import { useGame } from "@/store/GameProvider";
import { PhaseActions } from "./PhaseActions";
import { PhaseSummary } from "./PhaseSummary";
import { PhaseTimeline } from "./PhaseTimeline";
import { PlaybackModal } from "./PlaybackModal";
import { PlayerPanel } from "./PlayerPanel";

export function PlayScreen() {
  const { store, dispatch } = useGame();
  const { game } = store;

  if (!store.ready) return null;
  if (!game) return <EmptyCareer />;

  return (
    <>
      <PhaseTimeline game={game} />
      <PhaseSummary game={game} />
      <PlayerPanel game={game} changeFrom={store.changeFrom} onAct={(action) => dispatch({ type: "act", action })} />
      <PhaseActions
        game={game}
        onAct={(action) => dispatch({ type: "act", action })}
        onAuto={(stopAt) => dispatch({ type: "auto", stopAt })}
      />
      {store.playback && (
        <PlaybackModal playback={store.playback} onClose={() => dispatch({ type: "playback_end" })} />
      )}
    </>
  );
}
