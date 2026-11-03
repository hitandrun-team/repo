import { ATTRIBUTE, BATTER_OVR_WEIGHTS, PITCHER_OVR_WEIGHTS } from "@/content/tuning";
import type { Player } from "../model/types";
import { BATTER_ATTRIBUTES, PITCHER_ATTRIBUTES, type Attribute } from "../model/values";

export function attributeKeys(player: Player): readonly Attribute[] {
  return player.playerType === "batter" ? BATTER_ATTRIBUTES : PITCHER_ATTRIBUTES;
}

export function hasAttribute(player: Player, attribute: Attribute): boolean {
  return attributeKeys(player).includes(attribute);
}

export function getAttribute(player: Player, attribute: Attribute): number {
  return (player.attributes as Record<Attribute, number>)[attribute];
}

function weightOf(player: Player, attribute: Attribute): number {
  const weights: Record<string, number> =
    player.playerType === "batter" ? BATTER_OVR_WEIGHTS : PITCHER_OVR_WEIGHTS;
  return weights[attribute] ?? 0;
}

// 반올림 전 OVR. 능력치의 가중 평균이다 (GAME_RULES 3.5, 가중치는 임시)
export function rawOvr(player: Player): number {
  return attributeKeys(player).reduce(
    (sum, attribute) => sum + getAttribute(player, attribute) * weightOf(player, attribute),
    0,
  );
}

export function calculateOvr(player: Player): number {
  return Math.round(rawOvr(player));
}

function withAttribute(player: Player, attribute: Attribute, value: number): Player {
  return { ...player, attributes: { ...player.attributes, [attribute]: value } } as Player;
}

// 능력치를 올린다. 능력치 최대값과, 잠재력이 정한 최대 OVR을 넘지 않게 자른다 (GAME_RULES 3.3)
export function raiseAttribute(player: Player, attribute: Attribute, amount: number): Player {
  const current = getAttribute(player, attribute);
  let allowed = Math.min(amount, ATTRIBUTE.max - current);
  const weight = weightOf(player, attribute);
  if (weight > 0) {
    allowed = Math.min(allowed, Math.floor((player.potentialCap - rawOvr(player)) / weight));
  }
  if (allowed <= 0) return player;
  return withAttribute(player, attribute, current + allowed);
}

export function lowerAttribute(player: Player, attribute: Attribute, amount: number): Player {
  const current = getAttribute(player, attribute);
  return withAttribute(player, attribute, Math.max(ATTRIBUTE.min, current - amount));
}
