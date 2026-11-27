import type { JapanGroup } from "@/content/teams";
import type { AllStarEventId } from "@/content/tuning";
import type {
  Attribute,
  BatterArchetype,
  BatterAttribute,
  BatterPosition,
  BattingHand,
  CareerStatus,
  ContractType,
  Delivery,
  Level,
  PostseasonStage,
  Phase,
  PitcherArchetype,
  PitcherAttribute,
  PitcherPosition,
  PlayerType,
  PotentialGrade,
  RetireReason,
  Split,
  StatusKey,
  ThrowingHand,
} from "./values";

// 선수 외형. 숫자는 content/appearance.ts 목록의 순서다. 경기 결과에는 영향을 주지 않는다
export type Look = {
  skin: number;
  hair: number;
  hairColor: number;
  face: number;
  body: number;
  uniform: number;
  // 등번호 0~99
  number: number;
};

export type BatterGear = { bat: number };
export type PitcherGear = { delivery: Delivery; glove: number };

// 선수 생성 화면에서 사용자가 고르는 값 (GAME_RULES 3.1)
export type CreationInput = {
  name: string;
  playerType: PlayerType;
  position: BatterPosition | PitcherPosition;
  archetype: BatterArchetype | PitcherArchetype;
  throws: ThrowingHand;
  bats: BattingHand;
  // 출신 고등학교 코드
  school: string;
  look: Look;
  // 유형을 바꿔도 각자의 선택이 남도록 둘 다 들고 있는다. 선수에게는 고른 유형의 값만 들어간다
  gear: { batter: BatterGear; pitcher: PitcherGear };
};

// 유형에 따라 포지션·아키타입·능력치 종류가 달라서 둘로 나눈다.
export type BatterProfile = {
  playerType: "batter";
  position: BatterPosition;
  archetype: BatterArchetype;
  attributes: Record<BatterAttribute, number>;
  gear: BatterGear;
};

export type PitcherProfile = {
  playerType: "pitcher";
  position: PitcherPosition;
  archetype: PitcherArchetype;
  attributes: Record<PitcherAttribute, number>;
  gear: PitcherGear;
};

export type Player = (BatterProfile | PitcherProfile) & {
  name: string;
  throws: ThrowingHand;
  bats: BattingHand;
  school: string;
  look: Look;
  potential: PotentialGrade;
  // 잠재력으로 정해진 최대 OVR (GAME_RULES 3.3)
  potentialCap: number;
};

export type Status = Record<StatusKey, number>;

// ERD season_batting_stats와 같은 칸 + 수비 기록(chances·errors·greatPlays). 수비 칸은 ERD에 아직 없어서 서버에는 안 올라간다
export type BattingLine = {
  games: number;
  pa: number;
  ab: number;
  hits: number;
  doubles: number;
  triples: number;
  hr: number;
  rbi: number;
  runs: number;
  sb: number;
  bb: number;
  so: number;
  // 수비 기회, 실책, 호수비
  chances: number;
  errors: number;
  greatPlays: number;
};

// ERD season_pitching_stats와 같은 칸 + er(자책점).
// ERA 계산에 er이 필요한데 ERD에는 아직 없다 (FE.md 💬E1). 실책을 다루지 않으므로 지금은 실점과 같다.
export type PitchingLine = {
  // v17부터 집계. 예전 기록은 알 수 없으므로 null이며 통산 합계에도 추정해서 더하지 않는다.
  qs?: number | null;
  cg?: number | null;
  bf?: number | null;
  games: number;
  gs: number;
  wins: number;
  losses: number;
  saves: number;
  holds: number;
  outs: number;
  hitsAllowed: number;
  hrAllowed: number;
  bbAllowed: number;
  so: number;
  runsAllowed: number;
  er: number;
};

export type SplitLines = {
  batting?: Partial<Record<Split, BattingLine>>;
  pitching?: Partial<Record<Split, PitchingLine>>;
};

export type TeamRecord = { wins: number; losses: number };

// 선정 당시 점수와 별도 친선 경기 기록. 정규시즌·통산·타이틀에는 합산하지 않는다.
export type AllStarRecord = {
  ovr: number;
  popularity: number;
  score: number;
  selection: "starter" | "reserve" | "none";
  status: "pending" | "played" | "declined" | "injured" | "unselected";
  batting?: BattingLine;
  pitching?: PitchingLine;
  // 참가했을 때 벌어진 브레이크 이벤트. 삽화와 인기·사기 효과가 함께 결정된다.
  event?: AllStarEvent;
};

// 올스타 참가 뒤 벌어지는 이벤트 한 장면. 효과는 이미 record에 반영되어 있고, 여기선 화면 표시용 정보를 담는다.
export type AllStarEvent = { id: AllStarEventId; image: string; title: string; popularity: number; morale: number };

// 리그 순위표 한 줄. strength는 이번 시즌 구단 전력이고, 다른 구단끼리의 승부에만 쓴다 (GAME_RULES 5.3)
export type Standing = TeamRecord & { teamCode: string; strength: number; group?: JapanGroup };

// 지금 순위. gap은 비교 대상(target위) 구단과의 경기 차다
export type RankStatus = { rank: number; target: number; gap: number };

// 시즌이 끝날 때까지 가는 효과. 컨디션과 사기는 돌아가는 기준값이 오르고, recovery는 경기당 피로 회복량에 더한다
export type SeasonBoost = { condition?: number; morale?: number; recovery?: number };

// 아이템·이벤트·수상이 함께 쓰는 효과 형식 (FE.md 8장)
export type Effect = {
  // 능력치 변화량. 잠재력이 정한 최대 OVR은 넘지 않는다
  attributes?: Partial<Record<Attribute, number>>;
  // 아키타입의 주 능력치 변화량. 타자와 투수가 함께 쓰는 이벤트에 쓴다
  focus?: number;
  // 최대 OVR 변화량. 등급 범위를 넘으면 잠재력 등급도 한 칸 오른다
  potential?: number;
  status?: Partial<Status>;
  season?: SeasonBoost;
  money?: number;
  trainings?: number;
};

// 지금 답을 기다리는 이벤트. gameNumber는 시즌 몇 번째 경기 뒤에 일어났는지 (1부터)
export type PendingEvent = { code: string; gameNumber: number };

// 답을 마친 이벤트. option은 고른 선택지의 순서다
export type EventRecord = PendingEvent & { option: number; success: boolean };

// 시즌 기록에 남는 부상. gameNumber는 시즌 몇 번째 경기에서 다쳤는지 (1부터), games는 실제로 빠진 경기 수.
// seasonEnding은 치료가 끝나기 전에 시즌이 끝났다는 표시다 (시즌 아웃)
export type InjuryRecord = { code: string; gameNumber: number; games: number; seasonEnding?: boolean };

// 지금 치료 중인 부상
export type ActiveInjury = { code: string; gamesLeft: number };

export type Contract = {
  type: ContractType;
  teamCode: string;
  startSeason: number;
  endSeason: number;
  salary: number;
  // 1군 보장 제안으로 맺은 계약. 계약 첫 시즌은 OVR과 상관없이 1군에서 시작한다
  callUp?: boolean;
};

// 포스트시즌 시리즈 하나. high는 윗 순위 팀, low는 올라온 팀이다
export type BracketSeries = {
  stage: PostseasonStage;
  high: string;
  low: string;
  highWins: number;
  lowWins: number;
};

// 포스트시즌 경기를 치른 뒤의 시리즈 상황. 진행 팝업에서 보여 준다
export type SeriesProgress = { stage: PostseasonStage; opponent: string; wins: number; losses: number; finished: boolean };

// 끝난 시즌 하나 (ERD career_seasons + 구간별 기록)
export type SeasonRecord = SplitLines & {
  service?: "active" | "sangmu";
  national?: NationalRecord;
  allStar?: AllStarRecord;
  seasonNo: number;
  year: number;
  age: number;
  teamCode: string;
  level: Level;
  ovrEnd: number;
  team: TeamRecord;
  postseason: boolean;
  champion: boolean;
  bracket: BracketSeries[];
  // 정규시즌 최종 순위. 세이브 형식 v1에서 넘어온 시즌은 모른다
  rank: number | null;
  // 일본은 당시의 조를 남겨 이후 시즌에도 통합 표/양대 리그의 순위 기준을 구분한다.
  group?: JapanGroup;
  salary: number;
  injuries: InjuryRecord[];
  gamesMissed: number;
  // 받은 상과 산 아이템의 코드
  awards: string[];
  items: string[];
  goal?: string;
  // 결산과 저장 스키마가 이미 보존하는 목표 약정액
  goalBonus?: number;
  // 목표를 이뤄 받은 인센티브. 못 이뤘으면 없다
  goalPaid?: number;
};

// 진행 중인 시즌
export type SeasonProgress = SplitLines & {
  service?: "active" | "sangmu";
  national?: NationalRecord;
  allStar?: AllStarRecord;
  tradeRequested?: boolean;
  team: TeamRecord;
  postseason: boolean;
  champion: boolean;
  bracket: BracketSeries[];
  // 투수 선발 로테이션에서 이 선수의 순서 (0~4)
  rotationSlot: number;
  injuries: InjuryRecord[];
  gamesMissed: number;
  standings: Standing[];
  events: EventRecord[];
  items: string[];
  // 이번 시즌에 고른 목표 (content/goals.ts)와 약속받은 구단주 인센티브 (💬G38)
  goal?: string;
  goalBonus?: number;
};

// 경기 하나의 기록. 진행 화면에서 보여 주는 용도라 세이브에는 넣지 않는다 (구간 합계만 저장한다)
export type GameLogEntry = SplitGame & {
  // 시즌 몇 번째 경기인지 (1부터)
  gameNumber: number;
  split: Split;
  teamWon: boolean;
  // 부상으로 빠진 경기
  missed: boolean;
  // 이 경기에서 다쳤다면 그 부상
  injury: InjuryRecord | null;
  // 이 경기가 끝난 뒤의 상태 (컨디션·사기·체력·피로). 진행 팝업의 몸 상태 줄이 쓴다
  status: Status;
  // 이 경기가 끝난 뒤의 팀 순위. 고교 대회 경기에는 없다
  rank?: RankStatus;
  // 포스트시즌이면 이 경기가 끝난 뒤의 시리즈 상황
  series?: SeriesProgress;
  // 고교 대회 경기면 어느 대회의 몇 라운드(0 = 32강)에서 누구와 붙었는지
  tournament?: { code: string; round: number; opponent: string };
};

type SplitGame = { batting?: BattingLine; pitching?: PitchingLine };

export type PendingDecision = "retirement" | "transfer" | null;

// 고교 대회 하나의 결과. wins는 이긴 경기 수(5면 우승), opponents는 만난 학교를 순서대로 적는다.
// 우승하지 못했으면 마지막 학교에 졌다
export type TournamentRecord = {
  code: string;
  wins: number;
  opponents: string[];
  batting?: BattingLine;
  pitching?: PitchingLine;
  awards: string[];
};

// 신인 드래프트 결과. rank는 뽑은 구단의 그해 순위다 (하위 팀부터 뽑는다)
export type DraftPick = { round: number; pick: number; overall: number; teamCode: string; rank: number; bonus: number };

// 고3 시즌 기록. 이 기능이 생기기 전에 만든 커리어에는 없다 (null)
export type HighSchoolRecord = { school: string; tournaments: TournamentRecord[]; draft: DraftPick | null };

// 시즌 결산에 온 이적 제안. years는 계약 기간, rank는 그 구단의 지난 시즌 순위다 (옛 세이브에는 없다)
// callUp: 퓨처스에서 활약한 선수에게 1군 자리를 보장하는 제안. 받아들이면 첫 시즌은 OVR과 상관없이 1군에서 뛴다
// star: 핵심 선수 특별 영입 (아래 리그의 고액 제안, 💬G35). 출전을 보장하지는 않는다
export type TransferOffer = { teamCode: string; years: number; salary: number; rank?: number; callUp?: boolean; star?: boolean; trade?: boolean };

// 엔진의 현재 상태 전체. 로컬 세이브와 서버의 career_saves.snapshot에 그대로 들어간다.
export type GameState = {
  formatVersion: 1;
  engineVersion: string;
  rulesVersion: string;
  seed: string;
  // 난수를 어디까지 뽑았는지. 이게 있어야 이어 하기와 처음부터 다시 계산한 결과가 같다.
  rngState: number;

  player: Player;
  status: Status;
  ovr: number;
  injury: ActiveInjury | null;

  careerStatus: CareerStatus;
  retireReason: RetireReason | null;

  seasonNo: number;
  year: number;
  age: number;
  phase: Phase;

  teamCode: string;
  level: Level;
  money: number;
  contracts: Contract[];

  trainingsLeft: number;
  specialTrainingsLeft: number;
  retirementRefusals: number;
  // 잠재력 쿠폰 보유 수 (💬G32)
  coupons: number;
  // 잠재력 강화 (자금·쿠폰 공통): 성공한 단계(0~5), 지금 단계에서 실패한 횟수(실패 보정), 자금으로 도전한 시즌들, 도전 기록
  potentialLevel: number;
  potentialFails: number;
  potentialTries: number[];
  potentialLog: PotentialAttempt[];
  // 은퇴 후 진로 코드 (content/postCareer.ts). 고르기 전에는 없다
  postCareer?: string;
  pendingDecision: PendingDecision;
  transferOffers: TransferOffer[];
  // 이벤트에 답할 때까지 경기가 멈춘다. 이때 phase는 first_half 또는 second_half다
  pendingEvent: PendingEvent | null;

  military?: MilitaryState;
  season: SeasonProgress;
  history: SeasonRecord[];
  // 고3 시즌. seasonNo가 0인 동안이 고교 시절이고, 드래프트 뒤 1시즌부터 프로다
  highSchool: HighSchoolRecord | null;
};

export type TrainingTarget = BatterAttribute | PitcherAttribute;

// 잠재력을 무엇으로 올리는지: 보유 자금 또는 잠재력 쿠폰
export type PotentialMethod = "money" | "coupon";

// 강화 도전 하나의 결과. 엔진이 한 번 정해서 남기고, 화면은 이것만 다시 보여 준다. cost는 자금(만 원) 또는 쿠폰 장수
export type PotentialAttempt = {
  seasonNo: number;
  phase: Phase;
  method: PotentialMethod;
  success: boolean;
  levelBefore: number;
  capBefore: number;
  capAfter: number;
  chance: number;
  cost: number;
};

// 사용자의 선택 하나. 선택 기록(career_saves.actions)에는 이것들이 순서대로 쌓인다.
export type MilitaryState = {
  status: "pending" | "active" | "sangmu" | "completed" | "exempt" | "not_required" | "legacy";
  decisionSeason?: number;
  planned?: "active" | "sangmu";
  startSeason?: number;
  returnTeam?: string;
  applications: { seasonNo: number; chance: number; accepted: boolean }[];
};

export type NationalGame = { opponent: string; stage: "group" | "semi" | "medal"; won: boolean; batting?: BattingLine; pitching?: PitchingLine };
export type NationalRecord = {
  reviewed?: boolean;
  games?: NationalGame[];
  competition: "olympics" | "asian_games";
  status: "pending" | "played" | "declined" | "injured" | "unselected";
  score: number;
  medal?: "gold" | "silver" | "bronze" | "none";
};

export type Action =
  | { type: "defer_military" }
  | { type: "national_acknowledge" }
  | { type: "apply_sangmu" }
  | { type: "enlist" }
  | { type: "national_decision"; participate: boolean }
  | { type: "allstar_decision"; participate: boolean }
  | { type: "request_trade" }
  | { type: "train"; attribute: TrainingTarget }
  | { type: "special_training"; attribute: TrainingTarget }
  | { type: "buy_item"; item: string }
  | { type: "raise_potential"; method: PotentialMethod }
  | { type: "choose_goal"; goal: string }
  // 은퇴 후 진로 (💬G39). 은퇴한 커리어에서만 받는다
  | { type: "choose_path"; path: string }
  | { type: "advance" }
  | { type: "event_choice"; option: number }
  // offer는 고른 제안의 순서다. null이면 지금 구단에 남는다
  | { type: "transfer_decision"; offer: number | null }
  | { type: "retirement_decision"; retire: boolean }
  // 자진 은퇴. 은퇴 권고가 없어도 프로 시즌 결산에서 스스로 그만둔다 (FE.md 💬G28)
  | { type: "retire" };
