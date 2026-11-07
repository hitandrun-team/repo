import { EVENTS, findEvent, type EventCondition, type EventContent, type EventOption } from "@/content/events";
import { EVENT_RULES } from "@/content/tuning";
import { EngineError } from "../errors";
import { clamp } from "../match/performance";
import type { GameState } from "../model/types";
import type { Attribute } from "../model/values";
import { getAttribute, hasAttribute } from "../player/attributes";
import { applyEffect, canImprove, focusAttribute } from "../progression/effects";
import { chance, weightedPick, type Rng } from "../rng/rng";

// GAME_RULES 6의 시즌 중 이벤트. 경기를 치르다 이벤트가 나오면 답할 때까지 멈춘다.

function matches(when: EventCondition, state: GameState): boolean {
  if (when.level && when.level !== state.level) return false;
  if (when.playerType && when.playerType !== state.player.playerType) return false;
  if (when.minAge !== undefined && state.age < when.minAge) return false;
  if (when.maxAge !== undefined && state.age > when.maxAge) return false;
  return Object.entries(when.status ?? {}).every(([key, { min = 0, max = 100 }]) => {
    const value = state.status[key as keyof GameState["status"]];
    return value >= min && value <= max;
  });
}

// 성공해도 아무것도 안 오르는 이벤트는 뽑지 않는다. 예: 주·보조 능력치가 모두 99인 선수의 집중 훈련
function raisesNothing({ options }: EventContent, { player }: GameState): boolean {
  return options.some(({ success: { effect } }) => {
    const raised = Object.entries(effect.attributes ?? {}).filter(([attribute, amount]) => amount > 0 && hasAttribute(player, attribute as Attribute));
    const targets = raised.map(([attribute]) => attribute as Attribute);
    if ((effect.focus ?? 0) > 0) targets.push(focusAttribute(player));
    return targets.length > 0 && !targets.some((attribute) => canImprove(player, attribute));
  });
}

function available(state: GameState): EventContent[] {
  const used = state.season.events.map((event) => event.code);
  return EVENTS.filter((event) => !used.includes(event.code) && matches(event.when, state) && !raisesNothing(event, state));
}

// 경기가 끝날 때마다 부른다. 이벤트가 뽑히면 pendingEvent에 넣는다
export function rollEvent(draft: GameState, gameNumber: number, rng: Rng): void {
  const { events } = draft.season;
  if (draft.injury || events.length >= EVENT_RULES.maxPerSeason) return;
  const last = events[events.length - 1];
  if (last && gameNumber - last.gameNumber < EVENT_RULES.minGap) return;
  if (!chance(rng, EVENT_RULES.chancePerGame)) return;

  const candidates = available(draft);
  if (candidates.length === 0) return;
  const weights = Object.fromEntries(candidates.map((event) => [event.code, event.weight]));
  draft.pendingEvent = { code: weightedPick(rng, weights), gameNumber };
}

// 선택지의 성공 확률. 화면에도 이 값을 보여 준다
export function eventChance(option: EventOption, state: GameState): number {
  if (option.chance === undefined) return 1;
  if (!option.skill) return option.chance;
  const value =
    option.skill === "focus" ? getAttribute(state.player, focusAttribute(state.player)) : state.status[option.skill];
  const bonus = (value - EVENT_RULES.skillBase) * EVENT_RULES.skillPerPoint;
  return clamp(option.chance + bonus, EVENT_RULES.minChance, EVENT_RULES.maxChance);
}

export function resolveEvent(draft: GameState, optionIndex: number, rng: Rng): void {
  const pending = draft.pendingEvent;
  const option = pending && findEvent(pending.code)?.options[optionIndex];
  if (!pending || !option) throw new EngineError("지금은 고를 수 있는 이벤트가 없습니다.");

  const success = chance(rng, eventChance(option, draft));
  applyEffect(draft, (success ? option.success : (option.failure ?? option.success)).effect);
  draft.season.events.push({ ...pending, option: optionIndex, success });
  draft.pendingEvent = null;
}
