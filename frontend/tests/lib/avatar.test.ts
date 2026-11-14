import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BATS, DEFAULT_GEAR, DEFAULT_LOOK, GLOVES, HAIR_COLORS, HAIR_STYLES, SKIN_TONES, UNIFORMS } from "@/content/appearance";
import { DELIVERIES, createGame, type Delivery, type Look } from "@/engine";
import {
  AVATAR_HEIGHT,
  AVATAR_WIDTH,
  createAvatarBuffers,
  drawAvatar,
  drawCeremonyActor,
  specOfInput,
  specOfPlayer,
  type AvatarSpec,
} from "@/lib/character/avatar";
import { EFFECT_SHEETS } from "@/lib/character/effects";
import { breathing, motionFor, poseAt, type Motion } from "@/lib/character/poses";
import { randomAppearance } from "@/lib/character/random";
import { BATTER, STARTER } from "../engine/helpers";

const pitcher: AvatarSpec = { playerType: "pitcher", look: DEFAULT_LOOK, gear: DEFAULT_GEAR.pitcher, left: false };
const batter: AvatarSpec = { playerType: "batter", look: DEFAULT_LOOK, gear: DEFAULT_GEAR.batter, left: false };

// 투명 배경에 그린 그림을 비교하기 좋게 복사한다
function picture(spec: AvatarSpec, time = 0, background = false): number[] {
  const pose = poseAt(motionFor(spec.playerType, spec.gear), time);
  return [...drawAvatar(createAvatarBuffers(), spec, pose, { background }).data];
}

function withLook(change: Partial<Look>): AvatarSpec {
  return { ...pitcher, look: { ...DEFAULT_LOOK, ...change } };
}

describe("선수 그림", () => {
  it("같은 입력이면 같은 그림이 나온다", () => {
    expect(picture(pitcher)).toEqual(picture(pitcher));
  });

  it("그림이 캔버스 안에 있고 비어 있지 않다", () => {
    const pixels = picture(batter);
    expect(pixels).toHaveLength(AVATAR_WIDTH * AVATAR_HEIGHT);
    expect(pixels.filter(Boolean).length).toBeGreaterThan(1000);
  });

  it("피부, 머리, 머리색, 유니폼, 등번호를 바꾸면 그림이 바뀐다", () => {
    const base = picture(pitcher);
    const changes: Partial<Look>[] = [{ skin: 4 }, { hair: 1 }, { hair: 3 }, { hairColor: 3 }, { uniform: 3 }, { number: 42 }, { body: 2 }];
    for (const change of changes) expect(picture(withLook(change))).not.toEqual(base);
  });

  it("얼굴은 차분한 눈 하나로 통일해서, 예전 세이브의 face 값이 달라도 같은 그림이다", () => {
    expect(picture(withLook({ face: 1 }))).toEqual(picture(withLook({ face: 0 })));
  });

  it("목록의 모든 값으로 그릴 수 있다", () => {
    SKIN_TONES.forEach((_, skin) => expect(picture(withLook({ skin })).some(Boolean)).toBe(true));
    HAIR_STYLES.forEach((_, hair) => expect(picture(withLook({ hair })).some(Boolean)).toBe(true));
    HAIR_COLORS.forEach((_, hairColor) => expect(picture(withLook({ hairColor })).some(Boolean)).toBe(true));
    UNIFORMS.forEach((_, uniform) => expect(picture(withLook({ uniform })).some(Boolean)).toBe(true));
  });

  it("글러브와 배트를 바꾸면 그림이 바뀐다", () => {
    expect(GLOVES.length).toBeGreaterThanOrEqual(3);
    expect(BATS.length).toBeGreaterThanOrEqual(3);
    expect(picture({ ...pitcher, gear: { delivery: "overhand", glove: 2 } })).not.toEqual(picture(pitcher));
    expect(picture({ ...batter, gear: { bat: 2 } })).not.toEqual(picture(batter));
  });

  it("왼손잡이는 몸을 뒤집지만 글자는 뒤집지 않는다", () => {
    const right = picture(pitcher);
    const left = picture({ ...pitcher, left: true });
    expect(left).not.toEqual(right);
    // 몸 왼쪽 끝과 오른쪽 끝이 서로 바뀐다. 맨 위 줄의 등번호는 빼고 잰다
    const body = (pixels: number[]) => pixels.flatMap((c, i) => (c && i >= AVATAR_WIDTH * 8 ? [i % AVATAR_WIDTH] : []));
    const leftmost = (pixels: number[]) => Math.min(...body(pixels));
    const rightmost = (pixels: number[]) => Math.max(...body(pixels));
    expect(rightmost(left)).toBe(AVATAR_WIDTH - 1 - leftmost(right));
  });

  it("등번호는 왼손잡이여도 같은 자리에 뒤집히지 않고 나온다", () => {
    const corner = (pixels: number[]) => pixels.filter((_, i) => i % AVATAR_WIDTH < 9 && Math.floor(i / AVATAR_WIDTH) < 8);
    const numbered = withLook({ number: 23 });
    expect(corner(picture({ ...numbered, left: true }))).toEqual(corner(picture(numbered)));
  });

  it("그림은 64×64 픽셀이다", () => {
    expect(picture(pitcher)).toHaveLength(64 * 64);
  });

  it("모자를 벗으면 머리 모양마다 그림이 뚜렷이 다르다", () => {
    const bare = HAIR_STYLES.map((_, hair) => picture({ ...withLook({ hair }), bareHead: true }).join());
    expect(new Set(bare).size).toBe(HAIR_STYLES.length);
    expect(picture({ ...pitcher, bareHead: true })).not.toEqual(picture(pitcher));
  });

  it("타자는 배트를 들고 투수와 다른 그림이다", () => {
    expect(picture(batter)).not.toEqual(picture(pitcher));
  });

  it("배경을 켜면 빈칸이 없다", () => {
    expect(picture(pitcher, 0, true).every(Boolean)).toBe(true);
  });
});

describe("동작", () => {
  it("투구와 스윙은 시간표가 다르다", () => {
    const pitch = motionFor("pitcher", DEFAULT_GEAR.pitcher);
    const swing = motionFor("batter", DEFAULT_GEAR.batter);
    expect(pitch.duration).not.toBe(swing.duration);
    expect(pitch.impact).not.toBe(swing.impact);
  });

  it("움직이는 동안 자세가 바뀌고 끝나면 처음 자세로 돌아온다", () => {
    for (const spec of [pitcher, batter]) {
      const motion = motionFor(spec.playerType, spec.gear);
      expect(picture(spec, motion.impact)).not.toEqual(picture(spec, 0));
      expect(poseAt(motion, motion.duration).hip).toEqual(poseAt(motion, 0).hip);
    }
  });

  it("투구폼마다 다리 드는 높이, 보폭, 팔 위치, 동작 길이가 다르다", () => {
    const motions = DELIVERIES.map((delivery) => motionFor("pitcher", { delivery, glove: 0 }));
    const kinds = (read: (motion: Motion) => unknown) => new Set(motions.map((motion) => JSON.stringify(read(motion)))).size;
    expect(kinds((motion) => motion.keys[1].pose.leadFoot)).toBe(DELIVERIES.length);
    expect(kinds((motion) => motion.keys[2].pose.leadFoot)).toBe(DELIVERIES.length);
    expect(kinds((motion) => poseAt(motion, motion.impact).farHand)).toBe(DELIVERIES.length);
    expect(kinds((motion) => motion.duration)).toBe(DELIVERIES.length);
  });

  it("오버핸드는 머리 위에서, 언더핸드는 몸을 낮춰 허리 아래에서 공을 놓는다", () => {
    const release = (delivery: Delivery) => {
      const motion = motionFor("pitcher", { delivery, glove: 0 });
      return poseAt(motion, motion.impact);
    };
    const over = release("overhand");
    const under = release("underhand");
    expect(over.farHand[1]).toBeLessThan(over.head[1]);
    expect(under.farHand[1]).toBeGreaterThan(under.hip[1]);
    expect(under.head[1]).toBeGreaterThan(over.head[1]);
  });

  it("투구폼을 바꿔도 서 있는 자세는 같다", () => {
    const stands = DELIVERIES.map((delivery) => JSON.stringify(poseAt(motionFor("pitcher", { delivery, glove: 0 }), 0)));
    expect(new Set(stands).size).toBe(1);
  });

  it("두 발은 언제나 같은 쪽을 본다", () => {
    const motions = [...DELIVERIES.map((delivery) => motionFor("pitcher", { delivery, glove: 0 })), motionFor("batter", DEFAULT_GEAR.batter)];
    for (const { keys } of motions) {
      for (const { pose } of keys) expect(pose.backDir).toBe(pose.leadDir);
    }
  });

  it("타자는 준비 자세에서 배트를 머리 뒤로 눕혀 든다", () => {
    const { batAngle, nearHand, head } = poseAt(motionFor("batter", DEFAULT_GEAR.batter), 0);
    expect(batAngle).toBeLessThan(-90);
    expect(nearHand[0]).toBeLessThan(head[0]);
  });

  it("타자의 공을 맞히는 순간에 배트가 앞을 가리킨다", () => {
    const motion = motionFor("batter", DEFAULT_GEAR.batter);
    expect(poseAt(motion, motion.impact).batAngle % 360).toBe(-0);
  });

  it("대기 동작은 상체만 1픽셀 움직이고 발은 그대로다", () => {
    const pose = poseAt(motionFor("pitcher", DEFAULT_GEAR.pitcher), 0);
    const down = breathing(pose, 2);
    expect(down.leadFoot).toEqual(pose.leadFoot);
    expect(Math.abs(down.head[1] - pose.head[1])).toBeLessThanOrEqual(1);
  });
});

describe("선수 정보에서 그림 정보 꺼내기", () => {
  it("저장된 선수의 외형과 장비를 쓴다", () => {
    const { player } = createGame("avatar-player", { ...STARTER, throws: "left" });
    expect(specOfPlayer(player)).toEqual({ playerType: "pitcher", look: DEFAULT_LOOK, gear: DEFAULT_GEAR.pitcher, left: true });
  });

  it("타자는 타격 손으로, 투수는 투구 손으로 방향을 정한다", () => {
    expect(specOfInput({ ...BATTER, bats: "left", throws: "right" }, "right").left).toBe(true);
    expect(specOfInput({ ...STARTER, bats: "left", throws: "right" }, "right").left).toBe(false);
  });

  it("양타는 고른 타석으로 보여 준다", () => {
    expect(specOfInput({ ...BATTER, bats: "switch" }, "left").left).toBe(true);
    expect(specOfInput({ ...BATTER, bats: "switch" }, "right").left).toBe(false);
  });
});

describe("무작위 외형과 효과 그림", () => {
  it("무작위 외형은 항상 고를 수 있는 값이다", () => {
    for (let i = 0; i < 200; i++) {
      const { look, gear } = randomAppearance();
      expect(() => createGame("random-look", { ...BATTER, look, gear })).not.toThrow();
    }
  });

  it("효과 그림 파일이 있다", () => {
    for (const sheet of EFFECT_SHEETS) expect(existsSync(join("public", sheet.src))).toBe(true);
  });
});

describe("입단식 인물", () => {
  it("모든 외형과 동작에서 머리·목·몸이 끊김 없는 한 인물이다", () => {
    for (let hair = 0; hair < HAIR_STYLES.length; hair++) {
      for (let skin = 0; skin < SKIN_TONES.length; skin++) {
        for (const [time, handshake] of [[0, true], [.5, true], [1.25, true], [25 / 12, true], [37 / 12, true], [0, false], [25 / 12, false]] as const) {
          const { data, width, height } = drawCeremonyActor({ ...DEFAULT_LOOK, hair, skin }, time, handshake);
          const first = data.findIndex(Boolean), seen = new Set<number>([first]), pending = [first];
          while (pending.length) {
            const index = pending.pop()!;
            const x = index % width, y = Math.floor(index / width);
            const neighbors = [x > 0 ? index - 1 : -1, x + 1 < width ? index + 1 : -1, y > 0 ? index - width : -1, y + 1 < height ? index + width : -1];
            for (const neighbor of neighbors) {
              if (neighbor >= 0 && data[neighbor] && !seen.has(neighbor)) { seen.add(neighbor); pending.push(neighbor); }
            }
          }
          expect(seen.size, `hair=${hair}, skin=${skin}, time=${time}, handshake=${handshake}`).toBe(data.filter(Boolean).length);
        }
      }
    }
  });
});
