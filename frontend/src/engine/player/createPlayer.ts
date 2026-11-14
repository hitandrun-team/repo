import { BATS, GLOVES, LOOK_OPTION_COUNTS } from "@/content/appearance";
import { ALL_SCHOOLS } from "@/content/teams";
import {
  ATTRIBUTE,
  BATTER_FOCUS,
  PITCHER_FOCUS,
  POTENTIAL_CAP_RANGE,
  POTENTIAL_WEIGHTS,
} from "@/content/tuning";
import type { CreationInput, Player } from "../model/types";
import {
  BATTER_ATTRIBUTES,
  BATTING_HANDS,
  DELIVERIES,
  PITCHER_ATTRIBUTES,
  THROWING_HANDS,
  isBatterArchetype,
  isBatterPosition,
  isPitcherArchetype,
  isPitcherPosition,
  type Attribute,
} from "../model/values";
import { intBetween, weightedPick, type Rng } from "../rng/rng";

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 12;
// 한글, 영문, 숫자, 띄어쓰기만 쓸 수 있다
export const NAME_PATTERN = /^[가-힣a-zA-Z0-9 ]+$/;

function validChoice(value: number, count: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < count;
}

// 외형은 경기에 영향이 없지만, 세이브에 그대로 들어가서 입력 때도 같은 범위를 검사한다
function appearanceValid({ look, gear }: CreationInput): boolean {
  return (
    Object.entries(LOOK_OPTION_COUNTS).every(([key, count]) => validChoice(look[key as keyof typeof LOOK_OPTION_COUNTS], count)) &&
    validChoice(look.number, 100) &&
    validChoice(gear.batter.bat, BATS.length) &&
    validChoice(gear.pitcher.glove, GLOVES.length) &&
    DELIVERIES.includes(gear.pitcher.delivery)
  );
}

// 생성 화면의 입력을 검사한다. 문제가 없으면 빈 배열을 돌려준다.
export function validateCreationInput(input: CreationInput): string[] {
  const errors: string[] = [];
  const name = input.name.trim();
  if (!ALL_SCHOOLS.some((school) => school.code === input.school)) errors.push("출신 고등학교를 골라 주세요.");
  if (name.length === 0) errors.push("이름을 입력해 주세요.");
  else if (name.length < NAME_MIN_LENGTH) errors.push(`이름은 ${NAME_MIN_LENGTH}글자 이상으로 입력해 주세요.`);
  else if (name.length > NAME_MAX_LENGTH) errors.push(`이름은 ${NAME_MAX_LENGTH}글자 이하로 입력해 주세요.`);
  else if (!NAME_PATTERN.test(name)) errors.push("이름에는 한글, 영문, 숫자만 쓸 수 있어요.");

  if (input.playerType === "batter") {
    if (!isBatterPosition(input.position)) errors.push("타자 포지션을 골라 주세요.");
    if (!isBatterArchetype(input.archetype)) errors.push("타자 아키타입을 골라 주세요.");
  } else if (input.playerType === "pitcher") {
    if (!isPitcherPosition(input.position)) errors.push("선발 또는 불펜을 골라 주세요.");
    if (!isPitcherArchetype(input.archetype)) errors.push("투수 아키타입을 골라 주세요.");
  } else {
    errors.push("타자 또는 투수를 골라 주세요.");
  }

  if (!(THROWING_HANDS as readonly string[]).includes(input.throws)) errors.push("투구 방향을 골라 주세요.");
  if (!(BATTING_HANDS as readonly string[]).includes(input.bats)) errors.push("타격 방향을 골라 주세요.");
  if (!appearanceValid(input)) errors.push("외형을 다시 골라 주세요.");
  return errors;
}

// 초기 능력치: 모두 같은 기본값에서 시작하고 주·보조 능력치에만 보너스를 준다.
// 그래서 아키타입이 달라도 초기 OVR은 비슷하다 (GAME_RULES 3.1).
function initialAttributes<K extends Attribute>(
  rng: Rng,
  keys: readonly K[],
  [primary, secondary]: [K, K],
): Record<K, number> {
  const attributes = {} as Record<K, number>;
  for (const key of keys) {
    if (key === "durability") {
      attributes[key] = ATTRIBUTE.initialDurability + intBetween(rng, -ATTRIBUTE.durabilityNoise, ATTRIBUTE.durabilityNoise);
      continue;
    }
    const bonus = key === primary ? ATTRIBUTE.primaryBonus : key === secondary ? ATTRIBUTE.secondaryBonus : 0;
    attributes[key] = ATTRIBUTE.initial + bonus + intBetween(rng, -ATTRIBUTE.initialNoise, ATTRIBUTE.initialNoise);
  }
  return attributes;
}

// 입력이 올바르다고 가정한다. 먼저 validateCreationInput으로 검사할 것.
export function createPlayer(input: CreationInput, rng: Rng): Player {
  // 잠재력은 확률로 정해진다 (GAME_RULES 3.3)
  const potential = weightedPick(rng, POTENTIAL_WEIGHTS);
  const [capMin, capMax] = POTENTIAL_CAP_RANGE[potential];
  const potentialCap = intBetween(rng, capMin, capMax);

  const common = {
    name: input.name.trim(),
    throws: input.throws,
    bats: input.bats,
    school: input.school,
    look: input.look,
    potential,
    potentialCap,
  };

  if (input.playerType === "batter" && isBatterPosition(input.position) && isBatterArchetype(input.archetype)) {
    return {
      ...common,
      playerType: "batter",
      position: input.position,
      archetype: input.archetype,
      attributes: initialAttributes(rng, BATTER_ATTRIBUTES, BATTER_FOCUS[input.archetype]),
      gear: input.gear.batter,
    };
  }
  if (input.playerType === "pitcher" && isPitcherPosition(input.position) && isPitcherArchetype(input.archetype)) {
    return {
      ...common,
      playerType: "pitcher",
      position: input.position,
      archetype: input.archetype,
      attributes: initialAttributes(rng, PITCHER_ATTRIBUTES, PITCHER_FOCUS[input.archetype]),
      gear: input.gear.pitcher,
    };
  }
  throw new Error("createPlayer: 검사하지 않은 입력입니다. validateCreationInput을 먼저 호출하세요.");
}
