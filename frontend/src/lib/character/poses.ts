// 선수의 자세와 동작 시간표. 오른손잡이가 오른쪽을 보는 자세가 기준이고, 왼손잡이는 그림을 좌우로 뒤집는다.
// 좌표는 104×152 칸 기준이고 땅은 y = 146이다.

import type { BatterGear, Delivery, PitcherGear, PlayerType } from "@/engine";
import type { Point } from "./pixels";

export type Pose = {
  head: Point;
  chest: Point;
  hip: Point;
  // 앞다리는 공이 가는 쪽 다리다
  leadKnee: Point;
  leadFoot: Point;
  leadDir: number;
  // 앞코가 아래로 처지는 각도. 땅에서 뗀 발에 쓴다
  leadTilt: number;
  leadInFront: number;
  backKnee: Point;
  backFoot: Point;
  backDir: number;
  backTilt: number;
  // 투수는 글러브 손, 타자는 배트 아래쪽 손
  nearElbow: Point;
  nearHand: Point;
  // 투수는 공을 던지는 손. 타자는 팔꿈치만 쓰고 손은 배트 위에서 정해진다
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
  leadKnee: [67, 122],
  leadFoot: [69, 146],
  leadDir: 1,
  leadTilt: 0,
  leadInFront: 0,
  backKnee: [46, 122],
  backFoot: [42, 146],
  backDir: 1,
  backTilt: 0,
  nearElbow: [75, 92],
  nearHand: [72, 82],
  farElbow: [41, 92],
  farHand: [64, 86],
  farInFront: 1,
  batAngle: 0,
  ballFlight: 0,
};

type PitchKeys = { kick: Partial<Pose>; stride: Partial<Pose>; cock: Partial<Pose>; release: Partial<Pose>; follow: Partial<Pose>; frames: number[] };

// 투구폼마다 다리 드는 높이, 몸을 낮추는 정도, 팔이 지나는 길이 처음부터 끝까지 다르다
const DELIVERY_KEYS: Record<Delivery, PitchKeys> = {
  // 다리를 높이 들고 곧게 서서 팔을 머리 위로 내리꽂는다
  overhand: {
    kick: {
      head: [54, 50], chest: [52, 75], hip: [52, 99],
      leadKnee: [75, 90], leadFoot: [72, 113], leadTilt: 40, leadInFront: 1,
      backKnee: [50, 122], backFoot: [48, 146],
      nearElbow: [74, 94], nearHand: [72, 86], farElbow: [40, 90], farHand: [60, 88],
    },
    stride: {
      head: [58, 58], chest: [56, 83], hip: [54, 106],
      leadKnee: [80, 118], leadFoot: [90, 146], leadTilt: 0, leadInFront: 1,
      backKnee: [38, 124], backFoot: [26, 146],
      nearElbow: [80, 80], nearHand: [92, 70], farElbow: [32, 74], farHand: [22, 58], farInFront: 0,
    },
    cock: {
      head: [64, 60], chest: [62, 85], hip: [58, 108],
      leadKnee: [83, 124], leadFoot: [93, 146], backKnee: [42, 127], backFoot: [29, 146],
      nearElbow: [84, 96], nearHand: [84, 86], farElbow: [46, 66], farHand: [42, 46], farInFront: 0,
    },
    release: {
      head: [74, 66], chest: [71, 90], hip: [63, 112],
      leadKnee: [85, 127], leadFoot: [95, 146], backKnee: [47, 126], backFoot: [34, 140], backTilt: 20,
      nearElbow: [78, 104], nearHand: [66, 100], farElbow: [84, 46], farHand: [92, 26], farInFront: 0,
    },
    follow: {
      head: [80, 78], chest: [77, 100], hip: [66, 116],
      leadKnee: [89, 128], leadFoot: [95, 146], backKnee: [47, 110], backFoot: [34, 118], backTilt: 30,
      nearElbow: [80, 112], nearHand: [70, 106], farElbow: [71, 116], farHand: [56, 122], farInFront: 1, ballFlight: 1,
    },
    frames: [0, 8, 13, 15, 16, 19, 24, 31],
  },
  // 어깨를 조금 기울여 팔이 대각선으로 나온다
  three_quarter: {
    kick: {
      head: [56, 54], chest: [54, 79], hip: [53, 103],
      leadKnee: [74, 96], leadFoot: [72, 118], leadTilt: 35, leadInFront: 1,
      backKnee: [50, 124], backFoot: [47, 146],
      nearElbow: [74, 98], nearHand: [72, 90], farElbow: [40, 94], farHand: [60, 92],
    },
    stride: {
      head: [58, 62], chest: [56, 87], hip: [54, 109],
      leadKnee: [80, 120], leadFoot: [92, 146], leadTilt: 0, leadInFront: 1,
      backKnee: [37, 126], backFoot: [24, 146],
      nearElbow: [80, 86], nearHand: [92, 80], farElbow: [32, 82], farHand: [20, 70], farInFront: 0,
    },
    cock: {
      head: [65, 64], chest: [62, 89], hip: [58, 111],
      leadKnee: [84, 125], leadFoot: [95, 146], backKnee: [41, 129], backFoot: [28, 146],
      nearElbow: [84, 100], nearHand: [84, 92], farElbow: [42, 78], farHand: [34, 62], farInFront: 0,
    },
    release: {
      head: [78, 68], chest: [72, 93], hip: [63, 114],
      leadKnee: [87, 128], leadFoot: [97, 146], backKnee: [46, 128], backFoot: [32, 141], backTilt: 20,
      nearElbow: [78, 108], nearHand: [66, 104], farElbow: [92, 62], farHand: [108, 46], farInFront: 0,
    },
    follow: {
      head: [84, 80], chest: [79, 102], hip: [67, 117],
      leadKnee: [90, 129], leadFoot: [97, 146], backKnee: [46, 112], backFoot: [32, 120], backTilt: 30,
      nearElbow: [82, 114], nearHand: [72, 108], farElbow: [76, 118], farHand: [62, 120], farInFront: 1, ballFlight: 1,
    },
    frames: [0, 7, 12, 14, 15, 18, 23, 30],
  },
  // 다리를 낮게 들고 넓게 내디디며, 팔이 옆으로 수평하게 돈다
  sidearm: {
    kick: {
      head: [56, 58], chest: [54, 83], hip: [53, 106],
      leadKnee: [74, 104], leadFoot: [76, 126], leadTilt: 25, leadInFront: 1,
      backKnee: [48, 126], backFoot: [46, 146],
      nearElbow: [74, 102], nearHand: [72, 96], farElbow: [38, 100], farHand: [58, 98],
    },
    stride: {
      head: [56, 68], chest: [54, 92], hip: [52, 114],
      leadKnee: [80, 124], leadFoot: [98, 146], leadTilt: 0, leadInFront: 1,
      backKnee: [34, 128], backFoot: [18, 146],
      nearElbow: [78, 94], nearHand: [92, 90], farElbow: [30, 90], farHand: [14, 88], farInFront: 0,
    },
    cock: {
      head: [62, 72], chest: [59, 96], hip: [56, 116],
      leadKnee: [84, 127], leadFoot: [100, 146], backKnee: [38, 130], backFoot: [22, 146],
      nearElbow: [84, 104], nearHand: [86, 96], farElbow: [40, 98], farHand: [26, 98], farInFront: 0,
    },
    release: {
      head: [76, 74], chest: [71, 97], hip: [62, 117],
      leadKnee: [88, 129], leadFoot: [102, 146], backKnee: [45, 131], backFoot: [29, 143], backTilt: 15,
      nearElbow: [76, 112], nearHand: [64, 108], farElbow: [92, 96], farHand: [112, 92], farInFront: 1,
    },
    follow: {
      head: [86, 86], chest: [80, 107], hip: [68, 119],
      leadKnee: [92, 130], leadFoot: [102, 146], backKnee: [46, 116], backFoot: [30, 122], backTilt: 30,
      nearElbow: [76, 118], nearHand: [66, 112], farElbow: [68, 108], farHand: [48, 106], farInFront: 1, ballFlight: 1,
    },
    frames: [0, 6, 11, 13, 14, 17, 22, 28],
  },
  // 무릎을 깊게 굽혀 몸을 낮추고, 손이 땅을 스치듯 올라온다
  underhand: {
    kick: {
      head: [60, 70], chest: [56, 93], hip: [53, 112],
      leadKnee: [76, 108], leadFoot: [78, 128], leadTilt: 30, leadInFront: 1,
      backKnee: [44, 130], backFoot: [44, 146],
      nearElbow: [76, 112], nearHand: [76, 106], farElbow: [38, 110], farHand: [58, 108],
    },
    stride: {
      head: [68, 86], chest: [60, 106], hip: [52, 122],
      leadKnee: [80, 128], leadFoot: [100, 146], leadTilt: 0, leadInFront: 1,
      backKnee: [34, 134], backFoot: [16, 146],
      nearElbow: [86, 116], nearHand: [98, 112], farElbow: [36, 102], farHand: [22, 88], farInFront: 0,
    },
    cock: {
      head: [76, 92], chest: [66, 111], hip: [56, 124],
      leadKnee: [84, 130], leadFoot: [102, 146], backKnee: [38, 136], backFoot: [20, 146],
      nearElbow: [92, 124], nearHand: [102, 122], farElbow: [46, 126], farHand: [36, 136], farInFront: 0,
    },
    release: {
      head: [86, 96], chest: [74, 115], hip: [60, 125],
      leadKnee: [88, 131], leadFoot: [104, 146], backKnee: [42, 138], backFoot: [24, 146],
      nearElbow: [76, 130], nearHand: [62, 126], farElbow: [84, 134], farHand: [102, 136], farInFront: 1,
    },
    follow: {
      head: [88, 80], chest: [80, 102], hip: [68, 118],
      leadKnee: [92, 130], leadFoot: [104, 146], backKnee: [48, 118], backFoot: [32, 126], backTilt: 30,
      nearElbow: [80, 116], nearHand: [70, 112], farElbow: [96, 96], farHand: [108, 80], farInFront: 1, ballFlight: 1,
    },
    frames: [0, 8, 14, 16, 17, 20, 26, 33],
  },
};

// 타격 준비 자세. 손을 뒤쪽 어깨 옆에 모으고, 앞팔이 가슴을 가로지른다
const BAT_READY: Pose = {
  head: [60, 58],
  chest: [58, 84],
  hip: [58, 105],
  leadKnee: [76, 123],
  leadFoot: [80, 146],
  leadDir: 1,
  leadTilt: 0,
  leadInFront: 0,
  backKnee: [40, 123],
  backFoot: [34, 146],
  backDir: 1,
  backTilt: 0,
  nearElbow: [52, 96],
  nearHand: [33, 78],
  farElbow: [28, 92],
  farHand: [33, 70],
  farInFront: 1,
  // 배트를 머리 뒤로 살짝 눕힌다. 곧게 세우면 큰 헬멧에 가려 보이지 않는다
  batAngle: -118,
  ballFlight: 0,
};

const BAT_LOAD: Pose = {
  ...BAT_READY,
  head: [57, 58],
  chest: [54, 84],
  hip: [55, 105],
  leadKnee: [74, 117],
  leadFoot: [78, 137],
  leadTilt: 15,
  nearElbow: [48, 97],
  nearHand: [28, 80],
  farElbow: [23, 94],
  batAngle: -126,
};

const BAT_STRIDE: Pose = {
  ...BAT_READY,
  head: [62, 60],
  chest: [60, 86],
  hip: [60, 106],
  leadKnee: [80, 124],
  leadFoot: [86, 146],
  nearElbow: [52, 100],
  nearHand: [34, 88],
  farElbow: [30, 100],
  batAngle: -140,
};

// 손이 먼저 나가고 배트는 뒤에 남아 있다가 다음 장에서 한 번에 돌아 나온다
const BAT_LAG: Pose = {
  ...BAT_STRIDE,
  head: [64, 60],
  chest: [63, 86],
  hip: [62, 106],
  nearElbow: [62, 102],
  nearHand: [50, 94],
  farElbow: [44, 102],
  batAngle: -172,
};

const BAT_CONTACT: Pose = {
  ...BAT_LAG,
  head: [66, 60],
  chest: [66, 86],
  hip: [64, 106],
  backKnee: [44, 125],
  backFoot: [38, 146],
  nearElbow: [72, 100],
  nearHand: [62, 92],
  farElbow: [50, 100],
  batAngle: -360,
};

// 앞어깨 위로 배트를 넘긴다
const BAT_FOLLOW: Pose = {
  ...BAT_CONTACT,
  head: [65, 60],
  chest: [66, 86],
  hip: [65, 106],
  backKnee: [48, 123],
  backFoot: [44, 144],
  backTilt: 25,
  nearElbow: [90, 94],
  nearHand: [84, 80],
  farElbow: [62, 96],
  batAngle: -520,
};

export type Motion = { keys: Key[]; duration: number; impact: number };

function pitchMotion({ delivery }: PitcherGear): Motion {
  const { kick, stride, cock, release, follow, frames } = DELIVERY_KEYS[delivery];
  const kickPose = { ...PITCH_SET, ...kick };
  const stridePose = { ...kickPose, ...stride };
  const cockPose = { ...stridePose, ...cock };
  const releasePose = { ...cockPose, ...release };
  const followPose = { ...releasePose, ...follow };
  const poses = [PITCH_SET, kickPose, stridePose, cockPose, releasePose, followPose, followPose, PITCH_SET];
  return {
    keys: poses.map((pose, index) => ({ frame: frames[index], pose })),
    duration: frames[frames.length - 1] / FPS,
    impact: frames[4] / FPS,
  };
}

function swingMotion(): Motion {
  return {
    keys: [
      { frame: 0, pose: BAT_READY },
      { frame: 5, pose: BAT_LOAD },
      { frame: 8, pose: BAT_STRIDE },
      { frame: 9, pose: BAT_LAG },
      { frame: 10, pose: BAT_CONTACT },
      { frame: 12, pose: BAT_FOLLOW },
      { frame: 17, pose: BAT_FOLLOW },
      // -478도는 -118도와 같은 방향이다
      { frame: 24, pose: { ...BAT_READY, batAngle: -478 } },
    ],
    duration: 24 / FPS,
    impact: 10 / FPS,
  };
}

export function motionFor(playerType: PlayerType, gear: BatterGear | PitcherGear): Motion {
  return playerType === "batter" ? swingMotion() : pitchMotion(gear as PitcherGear);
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
    leadTilt: mix(a.leadTilt, b.leadTilt, t),
    leadInFront: near.leadInFront,
    backKnee: mixPoint(a.backKnee, b.backKnee, t),
    backFoot: mixPoint(a.backFoot, b.backFoot, t),
    backDir: near.backDir,
    backTilt: mix(a.backTilt, b.backTilt, t),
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

// MVP 축하: 한 손으로 트로피를 머리 옆 위로 든다 (그림 위쪽은 머리가 차지해서 옆으로 든다).
// 두 자세를 번갈아 보여 주면 트로피를 흔들어 올린다
const TROPHY_LOW: Pose = {
  head: [58, 53],
  chest: [56, 78],
  hip: [55, 103],
  leadKnee: [64, 124],
  leadFoot: [67, 146],
  leadDir: 1,
  leadTilt: 0,
  leadInFront: 0,
  backKnee: [47, 124],
  backFoot: [43, 146],
  backDir: 1,
  backTilt: 0,
  nearElbow: [74, 96],
  nearHand: [70, 112],
  farElbow: [24, 62],
  farHand: [18, 42],
  farInFront: 0,
  batAngle: -90,
  ballFlight: 0,
};

export const TROPHY_POSES: readonly Pose[] = [TROPHY_LOW, { ...TROPHY_LOW, head: [58, 52], farElbow: [23, 56], farHand: [17, 35] }];
