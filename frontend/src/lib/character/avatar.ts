// 선수 그림. 몸의 부위를 레이어처럼 쌓아서 그린다. 그림 파일 없이 코드로 그려서 외형이 바뀌면 바로 반영된다.
// 픽셀 버퍼에만 그리므로 브라우저 없이도 돌아간다. 화면에 올리는 일은 PlayerAvatar가 한다.

import { BATS, BODIES, GLOVES, HAIR_COLORS, SKIN_TONES, UNIFORMS, type Ramp } from "@/content/appearance";
import type { BatterGear, CreationInput, Look, PitcherGear, Player, PlayerType } from "@/engine";
import {
  capsule,
  color,
  createPixels,
  digits,
  disc,
  ellipse,
  line,
  overlay,
  poly,
  put,
  rect,
  stamp,
  type Pixels,
  type Point,
} from "./pixels";
import type { Pose } from "./poses";

export const AVATAR_WIDTH = 96;
export const AVATAR_HEIGHT = 112;

export type AvatarSpec = {
  playerType: PlayerType;
  look: Look;
  gear: BatterGear | PitcherGear;
  // 왼손잡이(좌투, 좌타)는 그림을 뒤집는다
  left: boolean;
};

type Colors = [number, number, number];

const INK = color("#1b1a22");
const WHITE = color("#ffffff");
const SHOE: Colors = [color("#17171c"), color("#2c2c34"), color("#e7e4dc")];
const BATTING_GLOVE: Colors = [color("#b9bcc4"), color("#e6e8ec"), color("#ffffff")];
const BALL_RED = color("#c8323a");

function colors(ramp: Ramp): Colors {
  return [color(ramp[0]), color(ramp[1]), color(ramp[2])];
}

// 왼쪽 위가 밝은 둥근 막대
function limb(q: Pixels, a: Point, b: Point, r: number, c: Colors, r1 = r): void {
  capsule(q, a, b, r, c[0], r1);
  const shift = (point: Point): Point => [point[0] - 0.7, point[1] - 0.7];
  capsule(q, shift(a), shift(b), r - 0.8, c[1], r1 - 0.8);
  if (r > 2.5) {
    const light = (point: Point): Point => [point[0] - 1.5, point[1] - 1.2];
    capsule(q, light(a), light(b), Math.max(0.6, r - 3), c[2], Math.max(0.6, r1 - 3));
  }
}

function shoe(q: Pixels, [x, y]: Point): void {
  poly(q, [[x + 5, y - 5], [x + 5, y - 1], [x - 10, y - 1], [x - 10, y - 3], [x - 4, y - 6], [x + 1, y - 7]], SHOE[1]);
  rect(q, x - 10, y - 1, 16, 1, SHOE[0]);
  line(q, [x - 5, y - 4], [x + 2, y - 4], SHOE[2]);
}

function leg(q: Pixels, hip: Point, knee: Point, foot: Point, thigh: number, pants: Colors, sock: Colors): void {
  const ankle: Point = [foot[0], foot[1] - 5];
  const calf: Point = [knee[0] + (ankle[0] - knee[0]) * 0.45, knee[1] + (ankle[1] - knee[1]) * 0.45];
  limb(q, calf, ankle, 3.2, sock, 2.8);
  limb(q, hip, knee, thigh, pants, thigh - 0.6);
  limb(q, knee, calf, thigh - 0.8, pants, 3.4);
  shoe(q, foot);
}

function torso(q: Pixels, chest: Point, hip: Point, width: number, jersey: Colors, trim: Colors, pants: Colors): void {
  const shoulder = 11 + width;
  const waist = 8 + width / 2;
  const length = Math.hypot(chest[0] - hip[0], chest[1] - hip[1]) || 1;
  const px = (chest[1] - hip[1]) / length;
  const py = -(chest[0] - hip[0]) / length;
  const side = (center: Point, half: number): [Point, Point] => [
    [center[0] + px * half, center[1] + py * half],
    [center[0] - px * half, center[1] - py * half],
  ];
  const [chestA, chestB] = side(chest, shoulder);
  const [hipA, hipB] = side(hip, waist);
  poly(q, [chestA, chestB, hipB, hipA], jersey[1]);
  disc(q, chestA[0], chestA[1] + 1, 3, jersey[1]);
  disc(q, chestB[0], chestB[1] + 1, 3, jersey[1]);

  // 오른쪽은 그늘, 왼쪽 위는 빛
  const [, shadeTop] = side(chest, shoulder - 3);
  const [, shadeBottom] = side(hip, waist - 2);
  const shaded = chestA[0] > chestB[0] ? [chestA, side(chest, shoulder - 3)[0], side(hip, waist - 2)[0], hipA] : [chestB, shadeTop, shadeBottom, hipB];
  poly(q, shaded, jersey[0]);

  // 단추 줄, 목선, 허리띠
  const seamTop: Point = [chest[0] - 3, chest[1] - 3];
  const seamBottom: Point = [hip[0] - 3, hip[1] - 3];
  line(q, seamTop, seamBottom, trim[1]);
  line(q, [chest[0] - 6, chest[1] - 4], [chest[0] + 1, chest[1] - 4], trim[1]);
  capsule(q, [hip[0] - waist + 1, hip[1]], [hip[0] + waist - 1, hip[1]], 1.4, color("#26262e"));
  capsule(q, [hip[0] - waist + 1, hip[1] + 3], [hip[0] + waist - 1, hip[1] + 3], 2.4, pants[1]);
}

function arm(q: Pixels, shoulder: Point, elbow: Point, hand: Point, r: number, sleeve: Colors, forearm: Colors, palm: Colors): void {
  limb(q, elbow, hand, r - 0.6, forearm, r - 1);
  limb(q, shoulder, elbow, r, sleeve, r - 0.5);
  disc(q, hand[0], hand[1], r - 0.2, palm[0]);
  disc(q, hand[0] - 0.5, hand[1] - 0.5, r - 1, palm[1]);
}

function baseballGlove(q: Pixels, [x, y]: Point, c: Colors): void {
  disc(q, x - 1, y, 7, c[1]);
  disc(q, x + 1, y + 1.5, 5.5, c[0]);
  disc(q, x - 1.5, y - 1, 4.5, c[1]);
  for (let i = -1; i <= 1; i++) line(q, [x + i * 3 - 1, y - 6], [x + i * 2 - 1, y - 1], c[0]);
  line(q, [x - 6, y - 2], [x - 3, y + 2], c[2]);
  put(q, x - 3, y - 4, c[2]);
}

function hairBack(q: Pixels, x: number, y: number, style: number, c: Colors): void {
  if (style === 1) {
    poly(q, [[x + 4, y - 4], [x + 15, y - 7], [x + 11, y - 2], [x + 16, y], [x + 11, y + 2], [x + 14, y + 6], [x + 5, y + 6]], c[1]);
    return;
  }
  if (style === 2) {
    [[11, -3], [13, 1], [11, 5], [7, 7]].forEach(([dx, dy]) => disc(q, x + dx, y + dy, 3.6, c[1]));
    [[10, -3], [12, 1], [10, 5]].forEach(([dx, dy]) => disc(q, x + dx - 0.8, y + dy - 0.8, 1.6, c[2]));
    return;
  }
  if (style === 3) {
    poly(q, [[x + 3, y - 5], [x + 12, y - 5], [x + 14, y + 8], [x + 12, y + 16], [x + 5, y + 14]], c[1]);
    line(q, [x + 10, y - 3], [x + 12, y + 12], c[2]);
    return;
  }
  poly(q, [[x + 4, y - 5], [x + 12, y - 5], [x + 12, y + 4], [x + 7, y + 7]], c[1]);
}

function face(q: Pixels, x: number, y: number, skin: Colors): void {
  rect(q, x - 9, y - 9, 19, 21, skin[1]);
  rect(q, x - 11, y - 7, 23, 16, skin[1]);
  rect(q, x - 10, y - 8, 21, 19, skin[1]);
  rect(q, x + 6, y - 8, 5, 18, skin[0]);
  rect(q, x + 8, y + 1, 4, 5, skin[1]);
  rect(q, x + 9, y + 2, 2, 3, skin[0]);
  rect(q, x - 9, y + 8, 11, 3, skin[2]);
}

function features(q: Pixels, x: number, y: number, kind: number, skin: Colors, hair: Colors): void {
  const dark = color("#1d1a1f");
  const eye = (ex: number) => {
    if (kind === 2) {
      line(q, [ex - 1, y + 3], [ex, y + 2], dark);
      line(q, [ex + 1, y + 2], [ex + 2, y + 3], dark);
      return;
    }
    rect(q, ex - 1, y + 1, 3, 4, dark);
    put(q, ex - 1, y + 1, WHITE);
    put(q, ex, y + 4, color("#2e6f6a"));
  };
  eye(x - 7);
  eye(x + 1);
  if (kind === 1) {
    line(q, [x - 9, y - 1], [x - 5, y], hair[1]);
    line(q, [x + 3, y - 1], [x - 1, y], hair[1]);
  } else {
    line(q, [x - 9, y - 1], [x - 5, y - 1], hair[1]);
    line(q, [x - 1, y - 1], [x + 3, y - 1], hair[1]);
  }
  rect(q, x - 4, y + 6, 2, 1, skin[0]);
  if (kind === 2) {
    line(q, [x - 7, y + 8], [x - 5, y + 9], dark);
    line(q, [x - 5, y + 9], [x - 2, y + 9], dark);
    line(q, [x - 2, y + 9], [x, y + 8], dark);
  } else {
    line(q, [x - 6, y + 8], [x - 1, y + 8], skin[0]);
  }
}

// 모자 아래로 보이는 앞머리와 구레나룻. 눈썹을 가리지 않게 외곽선 없이 바로 그린다
function frontHair(q: Pixels, x: number, y: number, style: number, c: Colors): void {
  rect(q, x + 4, y - 3, 8, 4, c[1]);
  rect(q, x + 4, y + 1, 3, 4, c[1]);
  put(q, x + 5, y - 2, c[2]);
  if (style === 2) {
    [-8, -3, 2].forEach((dx) => disc(q, x + dx, y - 2.5, 1.8, c[1]));
    return;
  }
  rect(q, x - 10, y - 3, 15, 2, c[1]);
  for (let dx = -9; dx < 5; dx += style === 1 ? 3 : 5) rect(q, x + dx, y - 1, 1, 1, c[1]);
}

function cap(q: Pixels, x: number, y: number, c: Colors): void {
  for (let row = -16; row <= -4; row++) {
    const half = Math.sqrt(Math.max(0, 1 - ((row + 4) / 13) ** 2)) * 12.5;
    rect(q, x - half, y + row, half * 2, 1, c[1]);
  }
  rect(q, x + 4, y - 13, 7, 9, c[0]);
  line(q, [x - 8, y - 13], [x - 3, y - 15], c[2]);
  rect(q, x - 12, y - 5, 24, 1, c[0]);
  poly(q, [[x - 11, y - 5], [x - 21, y - 3], [x - 22, y - 1], [x - 10, y - 2]], c[0]);
  line(q, [x - 12, y - 4], [x - 20, y - 3], c[2]);
  rect(q, x - 1, y - 17, 3, 1, c[2]);
}

function helmet(q: Pixels, x: number, y: number, c: Colors): void {
  for (let row = -17; row <= -2; row++) {
    const half = Math.sqrt(Math.max(0, 1 - ((row + 3) / 15) ** 2)) * 13.5;
    rect(q, x - half, y + row, half * 2, 1, c[1]);
  }
  rect(q, x + 5, y - 14, 8, 12, c[0]);
  poly(q, [[x + 3, y - 3], [x + 13, y - 3], [x + 13, y + 7], [x + 8, y + 9], [x + 5, y + 3]], c[1]);
  rect(q, x + 7, y, 3, 3, c[0]);
  line(q, [x - 9, y - 13], [x - 2, y - 16], c[2]);
  line(q, [x - 10, y - 11], [x - 8, y - 12], c[2]);
  poly(q, [[x - 12, y - 4], [x - 19, y - 2], [x - 19, y], [x - 10, y - 1]], c[0]);
}

function bat(q: Pixels, hand: Point, angle: number, c: Colors): void {
  const radians = (angle * Math.PI) / 180;
  const along = (distance: number): Point => [hand[0] + Math.cos(radians) * distance, hand[1] + Math.sin(radians) * distance];
  capsule(q, along(-6), along(36), 1.1, c[0], 2.7);
  capsule(q, along(-6), along(36), 0.6, c[1], 2.1);
  line(q, along(10), along(34), c[2]);
  disc(q, along(-7)[0], along(-7)[1], 1.8, c[0]);
}

function drawField(p: Pixels, isBatter: boolean): void {
  const { width } = p;
  rect(p, 0, 0, width, 22, color("#dbe8ec"));
  rect(p, 0, 22, width, 22, color("#e7eeee"));
  // 관중석
  rect(p, 0, 44, width, 16, color("#c9ccc6"));
  for (let y = 46; y < 60; y += 3) {
    for (let x = (y % 2) * 2; x < width; x += 4) put(p, x, y, color(x % 8 === 0 ? "#b9a98f" : "#aeb6ae"));
  }
  rect(p, 0, 60, width, 2, color("#86a198"));
  // 조명탑
  [[8, 18], [84, 18]].forEach(([x, y]) => {
    rect(p, x + 2, y + 8, 2, 20, color("#a8afb0"));
    rect(p, x - 2, y, 10, 8, color("#c2c9ca"));
    for (let i = 0; i < 4; i++) rect(p, x - 1 + i * 2, y + 1, 1, 6, color("#eef2f0"));
  });
  // 잔디와 흙
  for (let y = 62; y < 112; y += 8) rect(p, 0, y, width, 8, color((y / 8) % 2 < 1 ? "#b4c7a4" : "#aabf99"));
  ellipse(p, 48, 104, 54, 15, color("#cfae88"));
  ellipse(p, 48, 105, 46, 11, color("#d6b893"));
  if (isBatter) {
    poly(p, [[42, 102], [52, 102], [52, 105], [47, 108], [42, 105]], color("#f4f1e8"));
  } else {
    rect(p, 42, 101, 18, 2, color("#f4f1e8"));
  }
}

// 공이 날아가는 궤적. 작은 잔상만 남긴다
function drawBallFlight(p: Pixels, from: Point, flight: number): void {
  const x = from[0] - flight * 60;
  const y = from[1] + flight * 6;
  for (let i = 3; i >= 1; i--) put(p, x + i * 3, y - i * 0.2, color("#f6f2e6"));
  disc(p, x, y, 1.6, WHITE);
  put(p, x, y, BALL_RED);
}

function drawFigure(figure: Pixels, scratch: Pixels, spec: AvatarSpec, pose: Pose): void {
  const { look, playerType, gear } = spec;
  const isBatter = playerType === "batter";
  const uniform = UNIFORMS[look.uniform];
  const jersey = colors(uniform.jersey);
  const pants = colors(uniform.pants);
  const trim = colors(uniform.trim);
  const capColors = colors(uniform.cap);
  const skin = colors(SKIN_TONES[look.skin].ramp);
  const hair = colors(HAIR_COLORS[look.hairColor].ramp);
  const width = BODIES[look.body].width;
  const armWidth = 3.6 + width * 0.3;
  const thigh = 4.6 + width * 0.3;

  const part = (draw: (q: Pixels) => void) => {
    scratch.data.fill(0);
    draw(scratch);
    stamp(figure, scratch, INK);
  };

  const [cx, cy] = pose.chest;
  const nearShoulder: Point = [cx - 7 - width, cy];
  const farShoulder: Point = [cx + 7 + width, cy - 1];
  const palm = isBatter ? BATTING_GLOVE : skin;
  const [hx, hy] = [Math.round(pose.head[0]), Math.round(pose.head[1])];

  const farArm = () => part((q) => arm(q, farShoulder, pose.farElbow, pose.farHand, armWidth, jersey, trim, palm));
  const nearArm = () => {
    part((q) => arm(q, nearShoulder, pose.nearElbow, pose.nearHand, armWidth, jersey, trim, palm));
    if (!isBatter) part((q) => baseballGlove(q, pose.nearHand, colors(GLOVES[(gear as PitcherGear).glove].ramp)));
  };
  const heldBat = () => part((q) => bat(q, pose.nearHand, pose.batAngle, colors(BATS[(gear as BatterGear).bat].ramp)));
  const heldBall = () => {
    if (isBatter || pose.ballFlight > 0) return;
    part((q) => {
      disc(q, pose.farHand[0], pose.farHand[1] - 1, 2.2, color("#f6f2e6"));
      put(q, pose.farHand[0] - 1, pose.farHand[1] - 1, BALL_RED);
    });
  };

  // 그림자
  ellipse(figure, pose.hip[0], 101, 24, 3, color("#8f7a60"));

  part((q) => leg(q, pose.hip, pose.backKnee, pose.backFoot, thigh, pants, trim));
  if (!pose.farInFront) {
    if (isBatter) heldBat();
    farArm();
    heldBall();
  }
  part((q) => leg(q, pose.hip, pose.leadKnee, pose.leadFoot, thigh, pants, trim));
  part((q) => torso(q, pose.chest, pose.hip, width, jersey, trim, pants));

  part((q) => hairBack(q, hx, hy, look.hair, hair));
  part((q) => face(q, hx, hy, skin));
  features(figure, hx, hy, look.face, skin, hair);
  frontHair(figure, hx, hy, look.hair, hair);
  part((q) => (isBatter ? helmet(q, hx, hy, capColors) : cap(q, hx, hy, capColors)));

  nearArm();
  if (pose.farInFront) {
    farArm();
    heldBall();
    if (isBatter) heldBat();
  }
}

// 글자는 뒤집지 않으려고 그림을 올린 뒤에 그린다
function drawMarks(p: Pixels, spec: AvatarSpec, pose: Pose): void {
  const { look, left } = spec;
  const uniform = UNIFORMS[look.uniform];
  const at = (x: number, w: number) => (left ? AVATAR_WIDTH - x - w : x);
  const mark = color(uniform.mark);

  const logoX = at(Math.round(pose.head[0]) - 6, 5);
  const logoY = Math.round(pose.head[1]) - 12;
  rect(p, logoX, logoY, 1, 6, mark);
  rect(p, logoX + 4, logoY, 1, 6, mark);
  rect(p, logoX + 1, logoY + 2, 3, 1, mark);

  const text = String(look.number);
  const textWidth = text.length * 4 - 1;
  digits(p, at(Math.round(pose.chest[0]) + 1, textWidth), Math.round(pose.chest[1]) + 1, look.number, color(uniform.trim[1]));
}

export type DrawOptions = { background: boolean };

export function createAvatarBuffers() {
  return {
    frame: createPixels(AVATAR_WIDTH, AVATAR_HEIGHT),
    figure: createPixels(AVATAR_WIDTH, AVATAR_HEIGHT),
    scratch: createPixels(AVATAR_WIDTH, AVATAR_HEIGHT),
  };
}

export type AvatarBuffers = ReturnType<typeof createAvatarBuffers>;

export function drawAvatar(buffers: AvatarBuffers, spec: AvatarSpec, pose: Pose, { background }: DrawOptions): Pixels {
  const { frame, figure, scratch } = buffers;
  frame.data.fill(0);
  figure.data.fill(0);
  if (background) drawField(frame, spec.playerType === "batter");

  drawFigure(figure, scratch, spec, pose);
  overlay(frame, figure, spec.left);
  drawMarks(frame, spec, pose);

  if (pose.ballFlight > 0) {
    const start: Point = spec.left ? [AVATAR_WIDTH - pose.farHand[0], pose.farHand[1]] : pose.farHand;
    drawBallFlight(frame, start, spec.left ? -pose.ballFlight : pose.ballFlight);
  }
  return frame;
}

// 저장된 선수에서 그림 정보를 꺼낸다. 양타는 오른쪽 타석으로 보여 준다
export function specOfPlayer(player: Player): AvatarSpec {
  const left = player.playerType === "batter" ? player.bats === "left" : player.throws === "left";
  return { playerType: player.playerType, look: player.look, gear: player.gear, left };
}

// 생성 화면의 입력에서 그림 정보를 꺼낸다. side는 양타일 때 미리 볼 타석이다
export function specOfInput(input: CreationInput, side: "right" | "left"): AvatarSpec {
  const { playerType, look, gear, bats, throws } = input;
  const batting = bats === "switch" ? side : bats;
  return {
    playerType,
    look,
    gear: playerType === "batter" ? gear.batter : gear.pitcher,
    left: playerType === "batter" ? batting === "left" : throws === "left",
  };
}
