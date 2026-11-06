// 선수의 자세와 동작 시간표. 오른손잡이가 오른쪽을 보는 자세가 기준이고, 왼손잡이는 그림을 좌우로 뒤집는다.
// 좌표는 104×152 칸 기준이고 땅은 y = 146이다.

import type { BatterGear, Delivery, PitcherGear, PlayerType, Stance } from "@/engine";
import type { Point } from "./pixels";

export type Pose = {
  head: Point;
  chest: Point;
  hip: Point;
  // 앞다리는 투수·상대 쪽 다리다. 뒤에 그리는 다리가 몸 앞으로 나오는 자세는 leadInFront로 정한다
  leadKnee: Point;
  leadFoot: Point;
  leadDir: number;
  leadInFront: number;
  backKnee: Point;
  backFoot: Point;
  backDir: number;
  // 투수는 글러브 손, 타자는 배트 아래쪽 손
  nearElbow: Point;
  nearHand: Point;
  // 투수는 공을 던지는 손, 타자는 배트 위쪽 손
  farElbow: Point;
  farHand: Point;
  // 던지는 팔이 몸 앞으로 나오는 자세
  farInFront: number;
  // 배트가 가리키는 각도. 0은 오른쪽, -90은 위쪽이다
  batAngle: number;
  // 공이 손을 떠난 정도 (0이면 손에 있다)
  ballFlight: number;
};

// frame은 초당 15장 기준의 장 번호다. 끊어지는 픽셀 그림 느낌을 살리려고 장 단위로 움직인다
type Key = { frame: number; pose: Pose };

const FPS = 15;

const PITCH_SET: Pose = {
  head: [58, 54],
  chest: [56, 79],
  hip: [55, 103],
  leadKnee: [68, 122],
  leadFoot: [70, 146],
  leadDir: 1,
  leadInFront: 0,
  backKnee: [46, 122],
  backFoot: [44, 146],
  backDir: 1,
  nearElbow: [75, 92],
  nearHand: [72, 82],
  farElbow: [41, 92],
  farHand: [64, 86],
  farInFront: 1,
  batAngle: 0,
  ballFlight: 0,
};

// 목업과 같은 다리 든 자세
const PITCH_KICK: Pose = {
  ...PITCH_SET,
  head: [57, 54],
  chest: [62, 78],
  hip: [63, 100],
  leadKnee: [33, 103],
  leadFoot: [29, 120],
  leadDir: -1,
  leadInFront: 1,
  backKnee: [52, 120],
  backFoot: [45, 146],
  backDir: -1,
  nearElbow: [62, 92],
  nearHand: [50, 84],
  farElbow: [33, 84],
  farHand: [25, 68],
  farInFront: 0,
};

const PITCH_STRIDE: Pose = {
  ...PITCH_SET,
  head: [60, 60],
  chest: [58, 85],
  hip: [55, 108],
  leadKnee: [80, 120],
  leadFoot: [90, 146],
  leadDir: 1,
  leadInFront: 1,
  backKnee: [38, 126],
  backFoot: [24, 146],
  backDir: 1,
  nearElbow: [80, 84],
  nearHand: [92, 76],
  farElbow: [33, 80],
  farHand: [20, 66],
  farInFront: 0,
};

const PITCH_COCK: Pose = {
  ...PITCH_STRIDE,
  head: [65, 62],
  chest: [63, 87],
  hip: [59, 110],
  leadKnee: [83, 125],
  leadFoot: [93, 146],
  backKnee: [43, 128],
  backFoot: [29, 145],
  nearElbow: [82, 96],
  nearHand: [80, 90],
  farElbow: [45, 72],
  farHand: [43, 52],
};

const PITCH_FOLLOW: Pose = {
  ...PITCH_COCK,
  head: [80, 76],
  chest: [77, 99],
  hip: [66, 116],
  leadKnee: [89, 128],
  leadFoot: [95, 146],
  backKnee: [47, 112],
  backFoot: [31, 116],
  backDir: -1,
  nearElbow: [80, 112],
  nearHand: [70, 106],
  farElbow: [71, 116],
  farHand: [58, 124],
  farInFront: 1,
  ballFlight: 1,
};

// 투구폼마다 공을 놓는 팔의 위치와 몸을 낮추는 정도가 다르다
// 머리 위로 지나가는 폼은 팔이 얼굴을 가리지 않게 머리 뒤로 그린다
const RELEASE_ARM: Record<Delivery, { elbow: Point; hand: Point; lower: number; inFront: number }> = {
  overhand: { elbow: [86, 52], hand: [96, 34], lower: 0, inFront: 0 },
  three_quarter: { elbow: [92, 66], hand: [108, 52], lower: 2, inFront: 0 },
  sidearm: { elbow: [94, 88], hand: [112, 84], lower: 5, inFront: 1 },
  underhand: { elbow: [92, 116], hand: [108, 128], lower: 12, inFront: 1 },
};

function pitchRelease(delivery: Delivery): Pose {
  const { elbow, hand, lower, inFront } = RELEASE_ARM[delivery];
  return {
    ...PITCH_COCK,
    head: [74, 66 + lower],
    chest: [71, 90 + lower],
    hip: [63, 112 + lower / 2],
    leadKnee: [85, 127],
    leadFoot: [95, 146],
    backKnee: [47, 126],
    backFoot: [33, 138],
    nearElbow: [78, 104 + lower],
    nearHand: [67, 100 + lower],
    farElbow: elbow,
    farHand: hand,
    farInFront: inFront,
    ballFlight: 0,
  };
}

// 목업과 같은 타격 준비 자세
const BAT_READY: Pose = {
  head: [60, 58],
  chest: [58, 84],
  hip: [58, 105],
  leadKnee: [79, 122],
  leadFoot: [84, 146],
  leadDir: 1,
  leadInFront: 0,
  backKnee: [37, 122],
  backFoot: [28, 146],
  backDir: -1,
  nearElbow: [38, 88],
  nearHand: [18, 76],
  farElbow: [33, 68],
  farHand: [23, 64],
  farInFront: 1,
  batAngle: -64,
  ballFlight: 0,
};

const BAT_LOAD: Pose = {
  ...BAT_READY,
  head: [57, 58],
  chest: [54, 84],
  hip: [55, 105],
  leadKnee: [76, 118],
  leadFoot: [82, 138],
  nearElbow: [33, 90],
  nearHand: [12, 80],
  farElbow: [27, 72],
  farHand: [17, 68],
  batAngle: -56,
};

const BAT_STRIDE: Pose = {
  ...BAT_READY,
  head: [62, 60],
  chest: [60, 86],
  hip: [60, 106],
  leadKnee: [82, 123],
  leadFoot: [90, 146],
  nearElbow: [40, 94],
  nearHand: [26, 84],
  farElbow: [38, 76],
  farHand: [30, 74],
  batAngle: -32,
};

// 손이 먼저 나가고 배트는 뒤에 남아 있다가 다음 장에서 한 번에 돌아 나온다
const BAT_LAG: Pose = {
  ...BAT_STRIDE,
  head: [64, 60],
  chest: [63, 86],
  hip: [62, 106],
  nearElbow: [54, 98],
  nearHand: [48, 92],
  farElbow: [52, 84],
  farHand: [52, 88],
  batAngle: -176,
};

const BAT_CONTACT: Pose = {
  ...BAT_LAG,
  head: [66, 60],
  chest: [66, 86],
  hip: [64, 106],
  backKnee: [42, 124],
  backFoot: [34, 146],
  nearElbow: [56, 98],
  nearHand: [62, 90],
  farElbow: [52, 92],
  farHand: [58, 90],
  batAngle: -360,
};

const BAT_FOLLOW: Pose = {
  ...BAT_CONTACT,
  head: [65, 60],
  chest: [66, 86],
  hip: [65, 106],
  backKnee: [46, 122],
  backFoot: [40, 143],
  nearElbow: [68, 96],
  nearHand: [46, 86],
  farElbow: [64, 88],
  farHand: [50, 82],
  batAngle: -522,
};

// 스탠스는 앞발 위치를 바꾼다. 오픈은 앞발을 바깥으로 빼고, 클로즈드는 안쪽으로 내디딘다
const STANCE_SHIFT: Record<Stance, number> = { open: 7, square: 0, closed: -7 };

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
      // -424도는 -64도와 같은 방향이다
      { frame: 24, pose: { ...shifted(BAT_READY), batAngle: -424 } },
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
  const near = t < 0.5 ? a : b;
  return {
    head: mixPoint(a.head, b.head, t),
    chest: mixPoint(a.chest, b.chest, t),
    hip: mixPoint(a.hip, b.hip, t),
    leadKnee: mixPoint(a.leadKnee, b.leadKnee, t),
    leadFoot: mixPoint(a.leadFoot, b.leadFoot, t),
    leadDir: near.leadDir,
    leadInFront: near.leadInFront,
    backKnee: mixPoint(a.backKnee, b.backKnee, t),
    backFoot: mixPoint(a.backFoot, b.backFoot, t),
    backDir: near.backDir,
    nearElbow: mixPoint(a.nearElbow, b.nearElbow, t),
    nearHand: mixPoint(a.nearHand, b.nearHand, t),
    farElbow: mixPoint(a.farElbow, b.farElbow, t),
    farHand: mixPoint(a.farHand, b.farHand, t),
    farInFront: near.farInFront,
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
