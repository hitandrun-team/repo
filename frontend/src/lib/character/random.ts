// 외형을 무작위로 고른다. 그림만 바뀌고 경기에는 영향이 없어서 시드 고정 난수를 쓰지 않는다.

import { BATS, GLOVES, LOOK_OPTION_COUNTS } from "@/content/appearance";
import { DELIVERIES, STANCES, type CreationInput } from "@/engine";

function randomIndex(count: number): number {
  return Math.floor(Math.random() * count);
}

function randomOf<T>(list: readonly T[]): T {
  return list[randomIndex(list.length)];
}

export function randomAppearance(): Pick<CreationInput, "look" | "gear"> {
  return {
    look: {
      skin: randomIndex(LOOK_OPTION_COUNTS.skin),
      hair: randomIndex(LOOK_OPTION_COUNTS.hair),
      hairColor: randomIndex(LOOK_OPTION_COUNTS.hairColor),
      face: randomIndex(LOOK_OPTION_COUNTS.face),
      body: randomIndex(LOOK_OPTION_COUNTS.body),
      uniform: randomIndex(LOOK_OPTION_COUNTS.uniform),
      number: randomIndex(100),
    },
    gear: {
      batter: { stance: randomOf(STANCES), bat: randomIndex(BATS.length) },
      pitcher: { delivery: randomOf(DELIVERIES), glove: randomIndex(GLOVES.length) },
    },
  };
}
