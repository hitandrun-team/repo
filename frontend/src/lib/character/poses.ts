// 선수의 자세와 동작 시간표. 오른손잡이가 왼쪽을 보는 자세가 기준이고, 왼손잡이는 그림을 좌우로 뒤집는다.

import type { BatterGear, Delivery, PitcherGear, PlayerType, Stance } from "@/engine";
import type { Point } from "./pixels";

export type Pose = {
  hip: Point;
  chest: Point;
  head: Point;
  leadKnee: Point;
  leadFoot: Point;
  backKnee: Point;
  backFoot: Point;
  // 화면 앞쪽 팔. 투수는 글러브 손, 타자는 배트 아래쪽 손이다
  nearElbow: Point;
  nearHand: Point;
  // 화면 뒤쪽 팔. 투수는 공을 던지는 손, 타자는 배트 위쪽 손이다
  farElbow: Point;
  farHand: Point;
  // 던지는 팔이 몸 앞으로 나오는 자세
  farInFront: number;
  // 배트가 가리키는 각도. 0은 오른쪽, 90은 아래쪽이다
  batAngle: number;
  // 공이 손을 떠난 정도 (0이면 손에 있다)
  ballFlight: number;
};

// frame은 초당 15장 기준의 장 번호다. 끊어지는 픽셀 그림 느낌을 살리려고 장 단위로 움직인다
type Key = { frame: number; pose: Pose };

const FPS = 15;

const PITCH_SET: Pose = {
  hip: [52, 69],
  chest: [52, 50],
  head: [50, 30],
  leadKnee: [45, 84],
  leadFoot: [43, 100],
  backKnee: [59, 84],
  backFoot: [62, 100],
  nearElbow: [43, 58],
  nearHand: [45, 48],
  farElbow: [62, 58],
  farHand: [48, 47],
  farInFront: 0,
  batAngle: 0,
  ballFlight: 0,
};

const PITCH_KICK: Pose = {
  ...PITCH_SET,
  hip: [55, 67],
  chest: [56, 49],
  head: [55, 29],
  leadKnee: [41, 63],
  leadFoot: [46, 80],
  backKnee: [58, 84],
  backFoot: [58, 100],
  nearElbow: [48, 57],
  nearHand: [47, 46],
  farElbow: [64, 56],
  farHand: [50, 45],
};

const PITCH_STRIDE: Pose = {
  ...PITCH_SET,
  hip: [49, 73],
  chest: [51, 55],
  head: [48, 36],
  leadKnee: [32, 80],
  leadFoot: [25, 100],
  backKnee: [63, 86],
  backFoot: [73, 99],
  nearElbow: [35, 52],
  nearHand: [25, 47],
  farElbow: [69, 56],
  farHand: [80, 46],
};

const PITCH_COCK: Pose = {
  ...PITCH_STRIDE,
  hip: [45, 74],
  chest: [45, 57],
  head: [41, 39],
  leadKnee: [29, 84],
  leadFoot: [22, 100],
  backKnee: [59, 88],
  backFoot: [69, 98],
  nearElbow: [34, 60],
  nearHand: [36, 52],
  farElbow: [62, 48],
  farHand: [64, 34],
};

const PITCH_FOLLOW: Pose = {
  ...PITCH_COCK,
  hip: [37, 79],
  chest: [29, 65],
  head: [23, 51],
  leadKnee: [24, 89],
  leadFoot: [19, 100],
  backKnee: [49, 79],
  backFoot: [60, 75],
  nearElbow: [37, 72],
  nearHand: [43, 67],
  farElbow: [25, 74],
  farHand: [35, 86],
  farInFront: 1,
  ballFlight: 1,
};

// 투구폼마다 공을 놓는 팔의 위치가 다르다
const RELEASE_ARM: Record<Delivery, { elbow: Point; hand: Point; lower: number }> = {
  overhand: { elbow: [25, 37], hand: [15, 23], lower: 0 },
  three_quarter: { elbow: [22, 44], hand: [9, 34], lower: 1 },
  sidearm: { elbow: [22, 57], hand: [6, 54], lower: 3 },
  underhand: { elbow: [24, 74], hand: [11, 87], lower: 6 },
};

function pitchRelease(delivery: Delivery): Pose {
  const { elbow, hand, lower } = RELEASE_ARM[delivery];
  return {
    ...PITCH_COCK,
    hip: [39, 77 + lower / 2],
    chest: [33, 61 + lower],
    head: [30, 45 + lower],
    leadKnee: [25, 87],
    leadFoot: [19, 100],
    backKnee: [53, 87],
    backFoot: [63, 93],
    nearElbow: [35, 69 + lower],
    nearHand: [41, 63 + lower],
    farElbow: elbow,
    farHand: hand,
    ballFlight: 0,
  };
}

const BAT_READY: Pose = {
  hip: [53, 69],
  chest: [54, 50],
  head: [49, 30],
  leadKnee: [38, 84],
  leadFoot: [33, 100],
  backKnee: [67, 84],
  backFoot: [71, 100],
  nearElbow: [60, 56],
  nearHand: [68, 44],
  farElbow: [74, 52],
  farHand: [70, 40],
  farInFront: 0,
  batAngle: -68,
  ballFlight: 0,
};

const BAT_LOAD: Pose = {
  ...BAT_READY,
  hip: [56, 69],
  chest: [58, 51],
  head: [52, 31],
  leadKnee: [38, 79],
  leadFoot: [34, 93],
  nearElbow: [65, 58],
  nearHand: [74, 47],
  farElbow: [79, 56],
  farHand: [76, 43],
  batAngle: -52,
};

const BAT_STRIDE: Pose = {
  ...BAT_READY,
  hip: [50, 71],
  chest: [50, 53],
  head: [46, 34],
  leadKnee: [34, 85],
  leadFoot: [28, 100],
  nearElbow: [56, 60],
  nearHand: [64, 53],
  farElbow: [70, 61],
  farHand: [66, 50],
  batAngle: -28,
};

// 손이 먼저 나가고 배트는 뒤에 남아 있다가 다음 장에서 한 번에 돌아 나온다
const BAT_LAG: Pose = {
  ...BAT_STRIDE,
  hip: [48, 71],
  chest: [47, 54],
  nearElbow: [50, 62],
  nearHand: [56, 58],
  farElbow: [62, 64],
  farHand: [59, 56],
  batAngle: 12,
};

const BAT_CONTACT: Pose = {
  ...BAT_STRIDE,
  hip: [46, 71],
  chest: [44, 54],
  head: [42, 35],
  backKnee: [60, 87],
  backFoot: [68, 98],
  nearElbow: [42, 60],
  nearHand: [36, 60],
  farElbow: [48, 66],
  farHand: [39, 62],
  farInFront: 1,
  batAngle: 180,
};

const BAT_FOLLOW: Pose = {
  ...BAT_CONTACT,
  hip: [46, 71],
  chest: [42, 53],
  head: [41, 34],
  backKnee: [58, 85],
  backFoot: [65, 95],
  nearElbow: [36, 52],
  nearHand: [30, 40],
  farElbow: [44, 50],
  farHand: [33, 42],
  batAngle: 382,
};

// 스탠스는 앞발 위치를 바꾼다. 오픈은 앞발을 뒤로 빼고, 클로즈드는 안쪽으로 내디딘다
const STANCE_SHIFT: Record<Stance, number> = { open: 7, square: 0, closed: -6 };

function withStance(pose: Pose, stance: Stance): Pose {
  const shift = STANCE_SHIFT[stance];
  return {
    ...pose,
    leadFoot: [pose.leadFoot[0] + shift, pose.leadFoot[1]],
    leadKnee: [pose.leadKnee[0] + shift * 0.6, pose.leadKnee[1]],
  };
}

export type Motion = { keys: Key[]; duration: number; impact: number };

function pitchMotion({ delivery }: PitcherGear): Motion {
  const release = pitchRelease(delivery);
  return {
    keys: [
      { frame: 0, pose: PITCH_SET },
      { frame: 7, pose: PITCH_KICK },
      { frame: 12, pose: PITCH_STRIDE },
      { frame: 14, pose: PITCH_COCK },
      { frame: 15, pose: release },
      { frame: 18, pose: PITCH_FOLLOW },
      { frame: 23, pose: PITCH_FOLLOW },
      { frame: 30, pose: PITCH_SET },
    ],
    duration: 30 / FPS,
    impact: 15 / FPS,
  };
}

function swingMotion({ stance }: BatterGear): Motion {
  const shifted = (pose: Pose) => withStance(pose, stance);
  return {
    keys: [
      { frame: 0, pose: shifted(BAT_READY) },
      { frame: 5, pose: shifted(BAT_LOAD) },
      { frame: 8, pose: BAT_STRIDE },
      { frame: 9, pose: BAT_LAG },
      { frame: 10, pose: BAT_CONTACT },
      { frame: 12, pose: BAT_FOLLOW },
      { frame: 17, pose: BAT_FOLLOW },
      // 382도에서 292도로 돌아오면 -68도와 같은 방향이다
      { frame: 24, pose: { ...shifted(BAT_READY), batAngle: 292 } },
    ],
    duration: 24 / FPS,
    impact: 10 / FPS,
  };
}

export function motionFor(playerType: PlayerType, gear: BatterGear | PitcherGear): Motion {
  return playerType === "batter" ? swingMotion(gear as BatterGear) : pitchMotion(gear as PitcherGear);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixPoint(a: Point, b: Point, t: number): Point {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t)];
}

function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: mixPoint(a.hip, b.hip, t),
    chest: mixPoint(a.chest, b.chest, t),
    head: mixPoint(a.head, b.head, t),
    leadKnee: mixPoint(a.leadKnee, b.leadKnee, t),
    leadFoot: mixPoint(a.leadFoot, b.leadFoot, t),
    backKnee: mixPoint(a.backKnee, b.backKnee, t),
    backFoot: mixPoint(a.backFoot, b.backFoot, t),
    nearElbow: mixPoint(a.nearElbow, b.nearElbow, t),
    nearHand: mixPoint(a.nearHand, b.nearHand, t),
    farElbow: mixPoint(a.farElbow, b.farElbow, t),
    farHand: mixPoint(a.farHand, b.farHand, t),
    farInFront: t < 0.5 ? a.farInFront : b.farInFront,
    batAngle: mix(a.batAngle, b.batAngle, t),
    ballFlight: mix(a.ballFlight, b.ballFlight, t),
  };
}

export function poseAt(motion: Motion, time: number): Pose {
  const frame = Math.floor(time * FPS + 1e-6);
  const { keys } = motion;
  for (let i = 1; i < keys.length; i++) {
    if (frame <= keys[i].frame) {
      const from = keys[i - 1];
      const to = keys[i];
      return mixPose(from.pose, to.pose, (frame - from.frame) / (to.frame - from.frame));
    }
  }
  return keys[keys.length - 1].pose;
}

// 숨 쉬는 듯한 대기 동작. 머리와 상체가 1픽셀 오르내린다
export function breathing(pose: Pose, time: number): Pose {
  const offset = Math.sin(time * 3) > 0 ? 0 : 1;
  const down = (point: Point): Point => [point[0], point[1] + offset];
  return {
    ...pose,
    chest: down(pose.chest),
    head: down(pose.head),
    nearHand: down(pose.nearHand),
    farHand: down(pose.farHand),
    nearElbow: down(pose.nearElbow),
    farElbow: down(pose.farElbow),
  };
}
