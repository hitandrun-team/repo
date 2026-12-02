"use client";

import { useState } from "react";
import { EmptyCareer } from "@/components/EmptyCareer";
import { canRaisePotential, isHighSchool, nextTeam, postCareerEligible, FORCED_RETIREMENT_AGE } from "@/engine";
import { PostCareerDialog } from "@/features/career/PostCareer";
import { LoginPrompt } from "@/features/account/LoginPrompt";
import { loginAvailable } from "@/features/account/login";
import { useGame } from "@/store/GameProvider";
import { useSession } from "@/store/session";
import { BottomTabs, type PlayTab } from "./BottomTabs";
import { DraftModal } from "./DraftModal";
import { HandshakeModal } from "./HandshakeModal";
import { ItemShop } from "./ItemShop";
import { LevelChangeModal } from "./LevelChangeModal";
import { MvpCelebration } from "./MvpCelebration";
import { militaryDecisionDue } from "@/engine";
import { NationalTeamModal } from "./NationalTeamModal";
import { MilitaryPanel } from "./MilitaryPanel";
import { AllStarPanel } from "./AllStarPanel";
import { TradeRequest } from "./TradeRequest";
import { PhaseActions } from "./PhaseActions";
import { PhaseSummary } from "./PhaseSummary";
import { shownPhase } from "@/lib/timeline";
import { PhaseTimeline } from "./PhaseTimeline";
import { PlaybackModal } from "./PlaybackModal";
import { PlayerPanel } from "./PlayerPanel";
import { PlayerTab } from "./PlayerTab";
import { RecordsTab } from "./RecordsTab";
import { SchoolPlayback } from "./SchoolPlayback";
import { ChaseBoard, SeasonDesk } from "./SeasonDesk";
import { SeasonSummaryModal } from "./SeasonSummaryModal";
import { SeasonTab } from "./SeasonTab";
import { TransferOffers } from "./TransferOffers";
import tabs from "./tabs.module.css";
import { planActions, type TrainingPlan } from "./trainingPlan";

export function PlayScreen() {
  const { store, dispatch } = useGame();
  const { game } = store;
  const session = useSession();
  const [canLogin] = useState(loginAvailable);
  const [tab, setTab] = useState<PlayTab>("home");
  const [plan, setPlan] = useState<TrainingPlan>({});
  const [shopStage, setShopStage] = useState("");
  const [handshake, setHandshake] = useState(false);
  const [dismissedRetirement, setDismissedRetirement] = useState<string | null>(null);

  // 단계가 바뀌면 고르던 훈련은 비운다. 렌더 중에 값을 비교하는 React 권장 방식이다
  const stage = game ? `${game.seed}-${game.seasonNo}-${game.phase}` : "";
  const [planStage, setPlanStage] = useState(stage);
  if (stage !== planStage) {
    setPlanStage(stage);
    setPlan({});
  }

  if (!store.ready) return null;
  if (!game) return <EmptyCareer />;

  return (
    <div className={tabs.shell}>
      {tab === "home" && (
        <>
          <PhaseTimeline
            game={store.playback?.before ?? game}
            phase={shownPhase(game, store.playback)}
          />
          <PhaseSummary
            game={game}
            onOpenSummary={() => dispatch({ type: "summary_open" })}
          />
          <SeasonDesk game={game} onAct={(action) => dispatch({ type: "act", action })} />
          <AllStarPanel key={`allstar-${game.seed}-${game.seasonNo}`} game={game} onAct={(action) => dispatch({ type: "act", action })} />
          <TradeRequest key={`trade-${game.seed}-${game.seasonNo}`} game={game} onAct={(action) => dispatch({ type: "act", action })} />
          {(game.phase === "preseason" || game.phase === "allstar") &&
            game.careerStatus === "active" &&
            !isHighSchool(game) && game.military?.status !== "active" && (
              <ItemShop
                game={game}
                onOpen={() => setShopStage(stage)}
                onBuy={(item) =>
                  dispatch({ type: "act", action: { type: "buy_item", item } })
                }
              />
            )}
          <PlayerPanel
            game={game}
            changeFrom={store.changeFrom}
            plan={plan}
            onPlanChange={setPlan}
          />
          <ChaseBoard game={game} />
          <PhaseActions
            game={game}
            shopVisited={shopStage === stage}
            onAct={(action) => dispatch({ type: "act", action })}
            plan={plan}
            onPlanConfirm={() => {
              dispatch({ type: "act_all", actions: planActions(plan) });
              setPlan({});
            }}
            onPlanClear={() => setPlan({})}
          />
        </>
      )}
      {tab === "season" && <SeasonTab game={game} />}
      {tab === "player" && (
        <PlayerTab
          game={game}
          onRaisePotential={(method) =>
            dispatch({
              type: "act",
              action: { type: "raise_potential", method },
            })
          }
        />
      )}
      {tab === "records" && <RecordsTab game={game} />}
      <BottomTabs current={tab} onSelect={setTab} playerHint={canRaisePotential(game, "money") === null || canRaisePotential(game, "coupon") === null} />
      {game.careerStatus === "retired" && postCareerEligible(game) && dismissedRetirement !== game.seed && !store.playback && !store.seasonSummary && !store.celebration && (
        <PostCareerDialog game={game} onAct={(action) => dispatch({ type: "act", action })} onClose={() => setDismissedRetirement(game.seed)} />
      )}
      {store.playback && isHighSchool(store.playback.before) && (
        <SchoolPlayback
          game={game}
          playback={store.playback}
          onClose={() => dispatch({ type: "playback_end" })}
        />
      )}
      {store.playback && !isHighSchool(store.playback.before) && (
        <PlaybackModal
          game={game}
          playback={store.playback}
          onChoose={(option) =>
            dispatch({ type: "act", action: { type: "event_choice", option } })
          }
          onClose={() => dispatch({ type: "playback_end" })}
        />
      )}
      {store.celebration && (
        <MvpCelebration
          game={game}
          onClose={() => dispatch({ type: "celebration_close" })}
        />
      )}
      {store.seasonSummary && isHighSchool(game) && (
        <DraftModal
          game={game}
          onClose={() => dispatch({ type: "summary_close" })}
        />
      )}
      {store.seasonSummary && !isHighSchool(game) && (
        <SeasonSummaryModal
          game={game}
          onClose={() => dispatch({ type: "summary_close" })}
        />
      )}
      {store.welcome && canLogin && !session && (
        <LoginPrompt onClose={() => dispatch({ type: "welcome_close" })} />
      )}
      {store.levelChange && (
        <LevelChangeModal
          level={store.levelChange}
          onClose={() => dispatch({ type: "level_change_close" })}
        />
      )}
      {game.phase === "allstar" && (game.season.national?.status === "pending" || (game.season.national?.status === "played" && game.season.national.reviewed === false)) && !store.playback && !store.seasonSummary && !store.celebration && !store.levelChange && (
        <NationalTeamModal key={`national-${game.seed}-${game.seasonNo}`} game={game} onAct={action => dispatch({ type: "act", action })} />
      )}
      {militaryDecisionDue(game) && !store.playback && !store.seasonSummary && !store.celebration && !store.levelChange && !handshake && (
        <MilitaryPanel key={`military-${game.seed}-${game.seasonNo}`} game={game} onAct={action => dispatch({ type: "act", action })} />
      )}
      {/* 제안은 시즌 결산을 닫은 뒤에 뜬다 */}
      {game.pendingDecision === "transfer" && game.age < FORCED_RETIREMENT_AGE &&
        !store.playback &&
        !store.seasonSummary &&
        !store.celebration && (
          <TransferOffers
            game={game}
            onAct={(action) => {
              dispatch({ type: "act", action });
              // 입단을 고른 경우에만 악수 장면을 띄운다. 잔류(null)는 띄우지 않는다
              if (action.type === "transfer_decision" && action.offer !== null) setHandshake(true);
            }}
            onOpenSummary={() => dispatch({ type: "summary_open" })}
          />
        )}
      {/* 계약이 맺어져 다음 시즌 구단이 정해졌을 때만. 제안·결산 팝업과 겹치지 않게 한다 */}
      {handshake && nextTeam(game) && !game.pendingDecision && !store.playback && !store.seasonSummary && (
        <HandshakeModal game={game} onClose={() => setHandshake(false)} />
      )}
    </div>
  );
}
