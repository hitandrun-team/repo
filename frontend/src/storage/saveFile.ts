// 세이브의 형식과 검사. 로컬 저장과 파일 가져오기가 함께 쓴다.
// 세이브는 사용자가 고칠 수 있는 외부 데이터라서, 이 스키마를 통과한 것만 게임에 넣는다 (FE.md 9장).
//
// 호환성 규율: GameState 구조를 바꾸면 스키마가 타입 검사에서 걸린다. 그때 반드시 migrate.ts의
// SAVE_VERSION을 올리고 "vN → v(N+1)" 변환을 migrateSave에 추가한다. 이걸 빼먹으면 서버·로컬에
// 저장된 옛 세이브가 parseSave에서 거부되고, 로그인 복원(ServerCareerRestore)이 실패한다.
// 복원 실패는 조용히 넘기지 않고(activeCareerSave가 {kind:"unreadable"}로 이유를 전달) 사용자에게
// 알리며, 원본은 지우지 않는다 — 나중 버전이 마이그레이션을 붙이면 복구할 수 있도록.

import { z } from "zod";
import { BATS, GLOVES, LOOK_OPTION_COUNTS } from "@/content/appearance";
import { findEvent } from "@/content/events";
import { ALL_TOURNAMENTS, TOURNAMENT_ROUNDS, findSchoolAward, findTournament, tournamentsForSchool } from "@/content/highSchool";
import { ALL_SCHOOLS, JAPAN_FARM_TEAMS, JAPAN_TEAMS, KBO_FUTURES_TEAMS, LEAGUE_TEAMS, PRO_TEAMS, findTeam, japanConferenceOf, japanFarmGroupOf, leagueOf, schoolCountry, schoolLeague } from "@/content/teams";
import { ALL_STAR_EVENT_IDS, ATTRIBUTE, DRAFT, TRANSFER } from "@/content/tuning";
import {
  BATTER_ARCHETYPES,
  BATTER_ATTRIBUTES,
  BATTER_POSITIONS,
  BATTING_HANDS,
  CAREER_STATUSES,
  CONTRACT_TYPES,
  DELIVERIES,
  GAMES_PER_HALF,
  LEVELS,
  NAME_MAX_LENGTH,
  POSTSEASON_STAGES,
  NAME_MIN_LENGTH,
  NAME_PATTERN,
  PHASES,
  PITCHER_ARCHETYPES,
  PITCHER_ATTRIBUTES,
  PITCHER_POSITIONS,
  PLAYER_TYPES,
  POTENTIAL_GRADES,
  POTENTIAL_MAX_LEVEL,
  RETIRE_REASONS,
  THROWING_HANDS,
  type Action,
  type BattingLine,
  type CreationInput,
  type GameState,
  type PitchingLine,
} from "@/engine";
import { findGoal } from "@/content/goals";
import { findPostCareer } from "@/content/postCareer";
import { SAVE_VERSION, migrateSave } from "./migrate";

export type SaveFile = {
  saveVersion: typeof SAVE_VERSION;
  savedAt: string;
  // 시드와 함께 커리어를 처음부터 다시 계산하는 재료
  createdWith: CreationInput;
  actions: Action[];
  state: GameState;
};

export type SaveResult = { ok: true; save: SaveFile } | { ok: false; message: string };

const count = z.int().min(0).max(1_000_000);
// 돈은 만 원 단위다. MLB에서 오래 뛰면 100억 원(1,000,000)을 넘으므로 횟수와 따로 둔다
const amount = z.int().min(0).max(Number.MAX_SAFE_INTEGER);
const code = z.string().min(1).max(64);
const playerName = z.string().min(NAME_MIN_LENGTH).max(NAME_MAX_LENGTH).regex(NAME_PATTERN);
const statusValue = z.number().min(0).max(100);
const attributeValue = z.int().min(ATTRIBUTE.min).max(ATTRIBUTE.max);

const battingLine: z.ZodType<BattingLine> = z
  .object({
    games: count,
    pa: count,
    ab: count,
    hits: count,
    doubles: count,
    triples: count,
    hr: count,
    rbi: count,
    runs: count,
    sb: count,
    bb: count,
    so: count,
    chances: count,
    errors: count,
    greatPlays: count,
  })
  .refine(
    (line) =>
      line.games <= GAMES_PER_HALF &&
      line.errors + line.greatPlays <= line.chances &&
      line.ab <= line.pa &&
      line.hits <= line.ab &&
      line.doubles + line.triples + line.hr <= line.hits,
    "타격 기록의 범위가 맞지 않습니다.",
  );

const pitchingLine: z.ZodType<PitchingLine> = z
  .object({
    qs: count.nullable(),
    cg: count.nullable(),
    bf: count.nullable(),
    games: count,
    gs: count,
    wins: count,
    losses: count,
    saves: count,
    holds: count,
    outs: count,
    hitsAllowed: count,
    hrAllowed: count,
    bbAllowed: count,
    so: count,
    runsAllowed: count,
    er: count,
  })
  .refine(
    (line) =>
      line.games <= GAMES_PER_HALF &&
      line.gs <= line.games &&
      line.hrAllowed <= line.hitsAllowed &&
      line.er <= line.runsAllowed,
    "투구 기록의 범위가 맞지 않습니다.",
  );

const splitLines = {
  batting: z
    .object({
      first_half: battingLine.optional(),
      second_half: battingLine.optional(),
      postseason: battingLine.optional(),
    })
    .optional(),
  pitching: z
    .object({
      first_half: pitchingLine.optional(),
      second_half: pitchingLine.optional(),
      postseason: pitchingLine.optional(),
    })
    .optional(),
};

const teamRecord = z.object({ wins: count, losses: count });

const injuryRecord = z.object({
  code,
  gameNumber: count,
  games: count,
  seasonEnding: z.boolean().optional(),
});

const standing = z.object({
  teamCode: code,
  wins: count,
  losses: count,
  strength: z.number().min(-1).max(1),
  group: z.enum(["CL", "PL", "farm_east", "farm_central", "farm_west"]).optional(),
});

// 순위표: 한 리그의 구단이 한 번씩, 그 리그의 구단 수만큼. 구단을 늘리기 전 해외 리그 세이브는 10줄이라 그것도 받는다
const standingsTable = z.array(standing).superRefine((rows, context) => {
  const leagues = new Set(rows.map((row) => leagueOf(row.teamCode)));
  const [league] = leagues;
  const unique = new Set(rows.map((row) => row.teamCode)).size === rows.length;
  const sized = league !== undefined && (rows.length === LEAGUE_TEAMS[league].length || rows.length === 10 || (league === "KBO" && rows.length === KBO_FUTURES_TEAMS.length) || (league === "NPB" && rows.length === JAPAN_FARM_TEAMS.length));
  const futuresMembers = league !== "KBO" || rows.length !== 12 || rows.every((row) => KBO_FUTURES_TEAMS.some((team) => team.code === row.teamCode));
  if (leagues.size !== 1 || !unique || !sized || !futuresMembers) context.addIssue({ code: "custom", message: "순위표가 리그의 구단과 맞지 않습니다." });
  if (rows.some((row) => row.group !== undefined) || (league === "NPB" && rows.length === JAPAN_FARM_TEAMS.length)) {
    const farm = rows.some((row) => row.group?.startsWith("farm_"));
    const teams = farm ? JAPAN_FARM_TEAMS : JAPAN_TEAMS;
    if (league !== "NPB" || rows.length !== teams.length || rows.some((row) => !teams.some((team) => team.code === row.teamCode) || row.group !== (farm ? japanFarmGroupOf(row.teamCode) : japanConferenceOf(row.teamCode)))) {
      context.addIssue({ code:"custom", message:"일본 리그의 소속 조가 맞지 않습니다." });
    }
  }
});

const eventRecord = z.object({ code, gameNumber: count, option: count, success: z.boolean() });

const allStarEvent = z.object({ id: z.enum(ALL_STAR_EVENT_IDS), image: z.string(), title: z.string(), popularity: z.number(), morale: z.number() });

const allStarRecord = z.object({
  ovr: count, popularity: statusValue, score: z.number().min(0).max(100),
  selection: z.enum(["starter", "reserve", "none"]),
  status: z.enum(["pending", "played", "declined", "injured", "unselected"]),
  batting: battingLine.optional(), pitching: pitchingLine.optional(),
  event: allStarEvent.optional(),
});

const nationalRecord = z.object({
  reviewed: z.boolean().optional(),
  games: z.array(z.object({ opponent: code, stage: z.enum(["group", "semi", "medal"]), won: z.boolean(), batting: battingLine.optional(), pitching: pitchingLine.optional() })).max(4).optional(),
  competition: z.enum(["olympics", "asian_games"]),
  status: z.enum(["pending", "played", "declined", "injured", "unselected"]), score: z.number(),
  medal: z.enum(["gold", "silver", "bronze", "none"]).optional(),
});
const military = z.object({
  status: z.enum(["pending", "active", "sangmu", "completed", "exempt", "not_required", "legacy"]),
  decisionSeason: count.optional(), planned: z.enum(["active", "sangmu"]).optional(),
  startSeason: count.optional(), returnTeam: code.optional(),
  applications: z.array(z.object({ seasonNo: count, chance: z.number().min(0).max(1), accepted: z.boolean() })).max(100),
}).refine(m => !["active", "sangmu"].includes(m.status) || (m.startSeason !== undefined && m.returnTeam !== undefined), "복무 시작 시즌과 원소속 구단이 필요해요.");

const seasonCommon = {
  service: z.enum(["active", "sangmu"]).optional(),
  national: nationalRecord.optional(),
  allStar: allStarRecord.optional(),
  ...splitLines,
  goal: code.refine((value) => findGoal(value) !== undefined).optional(),
  goalBonus: amount.optional(),
  goalPaid: amount.optional(),
  team: teamRecord,
  postseason: z.boolean(),
  champion: z.boolean(),
  bracket: z
    .array(z.object({ stage: z.enum(POSTSEASON_STAGES), high: code, low: code, highWins: count, lowWins: count }))
    .max(POSTSEASON_STAGES.length),
  injuries: z.array(injuryRecord).max(200),
  gamesMissed: count,
  items: z.array(code).max(100),
};

const seasonRecord = z.object({
  ...seasonCommon,
  seasonNo: count,
  year: count,
  age: count,
  teamCode: code,
  level: z.enum(LEVELS),
  ovrEnd: count,
  rank: count.nullable(),
  group: z.enum(["CL", "PL", "farm_east", "farm_central", "farm_west"]).optional(),
  salary: amount,
  awards: z.array(code).max(50),
});

const seasonProgress = z.object({
  tradeRequested: z.boolean().optional(),
  ...seasonCommon,
  rotationSlot: count,
  // 리그마다 구단 수가 다르다 (대만 6, 한국 1군 10·퓨처스 12, 일본 1군 12·팜 14, 미국 14)
  standings: standingsTable,
  events: z.array(eventRecord).max(50),
});

const choice = (count: number) => z.int().min(0).max(count - 1);

const look = z.object({
  skin: choice(LOOK_OPTION_COUNTS.skin),
  // 2026-11-11에 잠깐 있던 헤어 4~7번(포니테일 등)은 없앴다. 그때 만든 선수는 단정한 머리로 읽는다
  hair: z.preprocess((value) => (typeof value === "number" && value >= LOOK_OPTION_COUNTS.hair ? 0 : value), choice(LOOK_OPTION_COUNTS.hair)),
  hairColor: choice(LOOK_OPTION_COUNTS.hairColor),
  face: choice(LOOK_OPTION_COUNTS.face),
  body: choice(LOOK_OPTION_COUNTS.body),
  uniform: choice(LOOK_OPTION_COUNTS.uniform),
  number: choice(100),
});

const batterGear = z.object({ bat: choice(BATS.length) });
const pitcherGear = z.object({ delivery: z.enum(DELIVERIES), glove: choice(GLOVES.length) });

const playerCommon = {
  name: playerName,
  throws: z.enum(THROWING_HANDS),
  bats: z.enum(BATTING_HANDS),
  school: code,
  look,
  potential: z.enum(POTENTIAL_GRADES),
  potentialCap: count,
};

const player = z.discriminatedUnion("playerType", [
  z.object({
    ...playerCommon,
    playerType: z.literal("batter"),
    position: z.enum(BATTER_POSITIONS),
    archetype: z.enum(BATTER_ARCHETYPES),
    attributes: z.object({
      contact: attributeValue,
      power: attributeValue,
      defense: attributeValue,
      speed: attributeValue,
      plate_discipline: attributeValue,
      durability: attributeValue,
    }),
    gear: batterGear,
  }),
  z.object({
    ...playerCommon,
    playerType: z.literal("pitcher"),
    position: z.enum(PITCHER_POSITIONS),
    archetype: z.enum(PITCHER_ARCHETYPES),
    attributes: z.object({
      velocity: attributeValue,
      control: attributeValue,
      stuff: attributeValue,
      breaking_ball: attributeValue,
      game_management: attributeValue,
      durability: attributeValue,
    }),
    gear: pitcherGear,
  }),
]);

// 고3 시즌 기록. 대회 경기 수는 대회마다 5경기를 넘지 않는다
const tournamentRecord = z.object({
  code: code.refine((value) => findTournament(value) !== undefined),
  wins: z.int().min(0).max(TOURNAMENT_ROUNDS.length),
  opponents: z.array(code.refine((value) => findTeam(value)?.league === "HIGH_SCHOOL")).max(TOURNAMENT_ROUNDS.length),
  batting: battingLine.optional(),
  pitching: pitchingLine.optional(),
  awards: z.array(code.refine((value) => findSchoolAward(value) !== undefined)).max(10),
});

const draftPick = z.object({
  round: z.int().min(1).max(DRAFT.rounds),
  pick: z.int().min(1).max(JAPAN_TEAMS.length),
  overall: z.int().min(1).max(DRAFT.rounds * JAPAN_TEAMS.length),
  teamCode: code.refine((value) => [...PRO_TEAMS,...JAPAN_TEAMS].some((team) => team.code === value)),
  rank: z.int().min(1).max(JAPAN_TEAMS.length),
  bonus: amount,
}).refine((pick) => {
  const teams=LEAGUE_TEAMS[leagueOf(pick.teamCode)].length;
  return pick.pick<=teams && pick.rank<=teams && pick.overall<=DRAFT.rounds*teams;
}, "드래프트 순위가 리그의 구단 수와 맞지 않습니다.");

const highSchool = z
  .object({
    school: code.refine((value) => findTeam(value)?.league === "HIGH_SCHOOL"),
    tournaments: z.array(tournamentRecord).max(ALL_TOURNAMENTS.length),
    draft: draftPick.nullable(),
  })
  .refine((record) => {
    const allowed=tournamentsForSchool(record.school);
    return (!record.draft || leagueOf(record.draft.teamCode)===schoolLeague(record.school)) &&
      record.tournaments.length<=allowed.length &&
      record.tournaments.every(t=>allowed.some(content=>content.code===t.code) && t.opponents.every(code=>schoolCountry(code)===schoolCountry(record.school)));
  }, "학교 국가와 대회·드래프트 리그가 맞지 않습니다.")
  .nullable();

const gameState: z.ZodType<GameState> = z.object({
  military: military.optional(),
  formatVersion: z.literal(1),
  engineVersion: z.string().max(20),
  rulesVersion: z.string().max(20),
  seed: z.string().min(1).max(100),
  rngState: z.int().min(0).max(0xffffffff),
  player,
  status: z.object({
    condition: statusValue,
    morale: statusValue,
    popularity: statusValue,
    stamina: statusValue,
    fatigue: statusValue,
  }),
  ovr: count,
  injury: z.object({ code, gamesLeft: count }).nullable(),
  careerStatus: z.enum(CAREER_STATUSES),
  retireReason: z.enum(RETIRE_REASONS).nullable(),
  seasonNo: count,
  year: count,
  age: count,
  phase: z.enum(PHASES),
  teamCode: code,
  level: z.enum(LEVELS),
  money: amount,
  contracts: z
    .array(
      z.object({
        type: z.enum(CONTRACT_TYPES),
        teamCode: code,
        startSeason: count,
        endSeason: count,
        salary: amount,
        callUp: z.boolean().optional(),
      }),
    )
    // 고교 시절에는 아직 계약이 없다
    .max(200),
  trainingsLeft: count,
  specialTrainingsLeft: count,
  retirementRefusals: count,
  coupons: count,
  potentialLevel: z.int().min(0).max(POTENTIAL_MAX_LEVEL),
  potentialFails: count,
  postCareer: code.refine((value) => findPostCareer(value) !== undefined).optional(),
  potentialTries: z.array(count).max(200),
  potentialLog: z
    .array(
      z.object({
        seasonNo: count,
        phase: z.enum(PHASES),
        method: z.enum(["money", "coupon"]),
        success: z.boolean(),
        levelBefore: z.int().min(0).max(POTENTIAL_MAX_LEVEL),
        capBefore: attributeValue,
        capAfter: attributeValue,
        chance: z.number().min(0).max(1),
        cost: amount,
      }),
    )
    .max(500),
  pendingDecision: z.enum(["retirement", "transfer"]).nullable(),
  transferOffers: z
    .array(
      z.object({
        teamCode: code.refine((value) => findTeam(value) !== undefined),
        years: count,
        salary: amount,
        rank: count.optional(),
        callUp: z.boolean().optional(),
        star: z.boolean().optional(),
        trade: z.boolean().optional(),
      }),
    )
    .max(TRANSFER.maxOffers),
  pendingEvent: z
    .object({ code: code.refine((value) => findEvent(value) !== undefined), gameNumber: count })
    .nullable(),
  season: seasonProgress,
  history: z.array(seasonRecord).max(100),
  highSchool,
});

const creationInput: z.ZodType<CreationInput> = z.object({
  name: playerName,
  playerType: z.enum(PLAYER_TYPES),
  position: z.enum([...BATTER_POSITIONS, ...PITCHER_POSITIONS]),
  archetype: z.enum([...BATTER_ARCHETYPES, ...PITCHER_ARCHETYPES]),
  throws: z.enum(THROWING_HANDS),
  bats: z.enum(BATTING_HANDS),
  school: code.refine((value) => ALL_SCHOOLS.some((school) => school.code === value)),
  look,
  gear: z.object({ batter: batterGear, pitcher: pitcherGear }),
});

const trainingTarget = z.union([z.enum(BATTER_ATTRIBUTES), z.enum(PITCHER_ATTRIBUTES)]);

const action: z.ZodType<Action> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("defer_military") }),
  z.object({ type: z.literal("national_acknowledge") }),
  z.object({ type: z.literal("apply_sangmu") }),
  z.object({ type: z.literal("enlist") }),
  z.object({ type: z.literal("national_decision"), participate: z.boolean() }),
  z.object({ type: z.literal("allstar_decision"), participate: z.boolean() }),
  z.object({ type: z.literal("request_trade") }),
  z.object({ type: z.literal("train"), attribute: trainingTarget }),
  z.object({ type: z.literal("special_training"), attribute: trainingTarget }),
  z.object({ type: z.literal("buy_item"), item: code }),
  z.object({ type: z.literal("raise_potential"), method: z.enum(["money", "coupon"]) }),
  z.object({ type: z.literal("choose_goal"), goal: code }),
  z.object({ type: z.literal("choose_path"), path: code }),
  z.object({ type: z.literal("advance") }),
  z.object({ type: z.literal("event_choice"), option: count }),
  z.object({ type: z.literal("retirement_decision"), retire: z.boolean() }),
  z.object({ type: z.literal("transfer_decision"), offer: count.nullable() }),
  z.object({ type: z.literal("retire") }),
]);

export const saveFileSchema: z.ZodType<SaveFile> = z
  .object({
    saveVersion: z.literal(SAVE_VERSION),
    savedAt: z.string().max(40),
    createdWith: creationInput,
    actions: z.array(action).max(5000),
    state: gameState,
  })
  .refine(
    (save) => save.createdWith.playerType === save.state.player.playerType,
    "선수 유형이 세이브 안에서 서로 다릅니다.",
  );

export function createSave(createdWith: CreationInput, actions: Action[], state: GameState): SaveFile {
  return { saveVersion: SAVE_VERSION, savedAt: new Date().toISOString(), createdWith, actions, state };
}

// 글자로 된 세이브를 읽어서 검사한다. 어떤 입력이 와도 에러를 던지지 않고 이유를 돌려준다
export function parseSave(text: string): SaveResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, message: "세이브 파일을 읽을 수 없어요." };
  }

  const migrated = migrateSave(raw);
  if (!migrated.ok) return migrated;

  const parsed = saveFileSchema.safeParse(migrated.value);
  if (!parsed.success) return { ok: false, message: "세이브 내용이 올바르지 않아요." };
  return { ok: true, save: parsed.data };
}
