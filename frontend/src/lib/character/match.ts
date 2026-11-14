import motion from "@/content/matchMotion.json";
import { DEFAULT_LOOK, UNIFORMS } from "@/content/appearance";
import type { Delivery, Player } from "@/engine";
import { createAvatarBuffers, drawAvatar, specOfPlayer, type AvatarSpec } from "./avatar";
import { createPixels, type Pixels, type Point } from "./pixels";
import type { Pose } from "./poses";

export const MATCH_WIDTH = 256;
export const MATCH_HEIGHT = 112;
export const MATCH_FPS = motion.fps;
export const MATCH_FRAMES = motion.frames;
export const MATCH_CONTACT = motion.contact;

const tracks = motion.tracks as unknown as Record<"batter" | Delivery, Pose[]>;
const BATTER = { x: 34, y: 40, size: 72 };
const PITCHER = { x: 172, y: 34, size: 64 };

export function matchFrameAt(milliseconds: number): number {
  return Math.floor(Math.max(0, milliseconds) * MATCH_FPS / 1000) % MATCH_FRAMES;
}

export function matchPose(role: "batter" | Delivery, frame: number): Pose {
  return tracks[role][Math.min(MATCH_FRAMES - 1, Math.max(0, Math.floor(frame)))];
}

// 내 선수가 투수일 때 상대는 공이 지난 뒤 스윙한다. 타자 장면의 접촉 포즈·타구와 구분한다.
export function matchBatterPose(player: Player, frame: number): Pose {
  return matchPose("batter", player.playerType === "pitcher" ? frame - 3 : frame);
}

function deliveryOf(player: Player): Delivery {
  return player.playerType === "pitcher" ? player.gear.delivery : "overhand";
}

function pointOnActor(point: Point, role: "batter" | "pitcher"): Point {
  const { x, y, size } = role === "batter" ? BATTER : PITCHER;
  const px = (point[0] + 20) / 2.25;
  return [x + (role === "pitcher" ? 63 - px : px) * size / 64, y + (point[1] - 8) / 2.25 * size / 64];
}

// 실제 타석 결과와 무관한 반복 삽화다. 내 타자는 타격, 내 투수의 상대는 헛스윙을 보여 준다.
export function matchBall(player: Player, frame: number): Point | null {
  const release = pointOnActor(matchPose(deliveryOf(player), motion.release).farHand, "pitcher");
  const bat = matchPose("batter", MATCH_CONTACT);
  const contact = pointOnActor([bat.nearHand[0] + 60, bat.nearHand[1]], "batter");
  if (frame < motion.release) return pointOnActor(matchPose(deliveryOf(player), frame).farHand, "pitcher");
  if (frame <= MATCH_CONTACT) {
    const t = (frame - motion.release) / (MATCH_CONTACT - motion.release);
    return [release[0] + (contact[0] - release[0]) * t, release[1] + (contact[1] - release[1]) * t];
  }
  if (player.playerType === "pitcher") {
    const t = (frame - MATCH_CONTACT) / (MATCH_CONTACT - motion.release);
    const position: Point = [contact[0] + (contact[0] - release[0]) * t, contact[1] + (contact[1] - release[1]) * t];
    return position[0] >= -8 ? position : null;
  }
  if (frame < MATCH_CONTACT + 12) {
    const t = frame - MATCH_CONTACT;
    return [contact[0] + t * 11, contact[1] - t * 6 + t * t * 0.12];
  }
  return null;
}

export function createMatchBuffers() {
  return { stage: createPixels(MATCH_WIDTH, MATCH_HEIGHT), batter: createAvatarBuffers(), pitcher: createAvatarBuffers() };
}

function paste(stage: Pixels, actor: Pixels, placement: typeof BATTER) {
  for (let y = 0; y < placement.size; y++) for (let x = 0; x < placement.size; x++) {
    const value = actor.data[Math.floor(y * 64 / placement.size) * 64 + Math.floor(x * 64 / placement.size)];
    const xx = x + placement.x, yy = y + placement.y;
    if (value && xx >= 0 && xx < stage.width && yy >= 0 && yy < stage.height) stage.data[yy * stage.width + xx] = value;
  }
}

export function drawMatchActors(buffers: ReturnType<typeof createMatchBuffers>, player: Player, frame: number): Pixels {
  buffers.stage.data.fill(0);
  const own = specOfPlayer(player);
  const opponentLook = { ...DEFAULT_LOOK, skin: 2, uniform: (own.look.uniform + 2) % UNIFORMS.length, number: 18 };
  const batter: AvatarSpec = player.playerType === "batter" ? own : { playerType: "batter", look: opponentLook, gear: { bat: 0 }, left: false };
  const pitcher: AvatarSpec = player.playerType === "pitcher" ? own : { playerType: "pitcher", look: opponentLook, gear: { delivery: "overhand", glove: 0 }, left: false };
  // 측면 카메라에서는 타자가 마운드 쪽, 투수가 홈플레이트 쪽을 본다.
  const options = { background: false, number: false, ball: false };
  paste(buffers.stage, drawAvatar(buffers.pitcher, { ...pitcher, left: true }, matchPose(deliveryOf(player), frame), options), PITCHER);
  paste(buffers.stage, drawAvatar(buffers.batter, { ...batter, left: false }, matchBatterPose(player, frame), options), BATTER);
  return buffers.stage;
}
