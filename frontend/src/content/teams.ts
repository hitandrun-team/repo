// 구단과 출신 학교. 구단은 친숙하도록 실제 구단의 별명을 쓰고 앞의 이름만 지명으로 바꾼다. 로고는 쓰지 않는다.
// ERD에서는 학교도 teams 테이블에 들어간다. code는 바뀌지 않는 식별자다 (FE.md 💬E6).
import { JAPAN_SCHOOLS } from "./japanSchools.ts";

export type CountryCode = "KR" | "JP";
export const COUNTRIES: { code: CountryCode; name: string }[] = [{code:"KR",name:"대한민국"},{code:"JP",name:"일본"}];

// 리그 코드는 ERD의 teams.league 값과 같다. 화면에는 LEAGUE_LABELS만 보여 준다
export const LEAGUE_CODES = ["KBO", "CPBL", "NPB", "MLB"] as const;
export type LeagueCode = (typeof LEAGUE_CODES)[number];

export const LEAGUE_LABELS: Record<LeagueCode, string> = {
  KBO: "한국 리그",
  CPBL: "대만 리그",
  NPB: "일본 리그",
  MLB: "미국 리그",
};

export type Conference = "AL" | "NL";

export const CONFERENCE_LABELS: Record<Conference, string> = {
  AL: "아메리칸 리그",
  NL: "내셔널 리그",
};

export type TeamContent = {
  code: string;
  name: string;
  league: LeagueCode | "HIGH_SCHOOL";
  // 미국 리그 구단만 있다
  conference?: Conference;
  // 구단 실력. 실제 리그의 최근 성적을 떠올릴 수 있게 정했고 리그마다 합이 0이다. 시즌 전력은 여기에 무작위 폭을 더한다
  rating?: number;
};

export const PRO_TEAMS: TeamContent[] = [
  { code: "seoul_twins", name: "서울 트윈스", league: "KBO", rating: 0.05 },
  { code: "incheon_landers", name: "인천 랜더스", league: "KBO", rating: 0 },
  { code: "suwon_wiz", name: "수원 위즈", league: "KBO", rating: 0 },
  { code: "daejeon_eagles", name: "대전 이글스", league: "KBO", rating: 0.02 },
  { code: "gwangju_tigers", name: "광주 타이거즈", league: "KBO", rating: 0.05 },
  { code: "daegu_lions", name: "대구 라이온즈", league: "KBO", rating: 0.03 },
  { code: "busan_giants", name: "부산 자이언츠", league: "KBO", rating: -0.03 },
  { code: "changwon_dinos", name: "창원 다이노스", league: "KBO", rating: -0.05 },
  { code: "gocheok_heroes", name: "고척 히어로즈", league: "KBO", rating: -0.08 },
  { code: "jamsil_bears", name: "잠실 베어스", league: "KBO", rating: 0.01 },
];

export type FuturesGroup = "north" | "south";
export const FUTURES_GROUP_LABELS: Record<FuturesGroup, string> = { north: "북부리그", south: "남부리그" };
// 제공된 편성표 기준. 모구단 코드는 유지하고 상무·울산은 퓨처스 전용으로 분리한다.
export const FUTURES_ONLY_TEAMS: TeamContent[] = [
  { code: "sangmu_phoenix", name: "상무 피닉스 야구단", league: "KBO", rating: 0 },
  { code: "ulsan_whales", name: "울산 웨일즈", league: "KBO", rating: 0 },
];
export const FUTURES_GROUPS: Record<FuturesGroup, string[]> = {
  north: ["daejeon_eagles", "jamsil_bears", "seoul_twins", "incheon_landers", "gocheok_heroes", "sangmu_phoenix"],
  south: ["daegu_lions", "busan_giants", "suwon_wiz", "gwangju_tigers", "changwon_dinos", "ulsan_whales"],
};
export const KBO_FUTURES_TEAMS = [...PRO_TEAMS, ...FUTURES_ONLY_TEAMS];
export function futuresGroupOf(code: string): FuturesGroup | undefined {
  return (["north", "south"] as const).find((group) => FUTURES_GROUPS[group].includes(code));
}
export function futuresTeamName(code: string): string {
  if (code === "gocheok_heroes") return "고양 히어로즈 퓨처스";
  if (code === "changwon_dinos") return "창원 다이노스 C팀";
  const only = [...FUTURES_ONLY_TEAMS, ...JAPAN_FARM_ONLY_TEAMS].find((team) => team.code === code);
  return only?.name ?? `${findTeam(code)?.name ?? code} ${leagueOf(code) === "NPB" ? "2군" : "퓨처스"}`;
}

// 해외 구단도 같은 방식이다
export const JAPAN_TEAMS: TeamContent[] = [
  { code: "tokyo_giants", name: "도쿄 자이언츠", league: "NPB", rating: 0.04 },
  { code: "osaka_tigers", name: "오사카 타이거스", league: "NPB", rating: 0.04 },
  { code: "nagoya_dragons", name: "나고야 드래곤즈", league: "NPB", rating: -0.05 },
  { code: "yokohama_baystars", name: "요코하마 베이스타즈", league: "NPB", rating: 0.02 },
  { code: "fukuoka_hawks", name: "후쿠오카 호크스", league: "NPB", rating: 0.06 },
  { code: "sapporo_fighters", name: "삿포로 파이터즈", league: "NPB", rating: 0.02 },
  { code: "sendai_eagles", name: "센다이 이글스", league: "NPB", rating: -0.04 },
  { code: "hiroshima_carp", name: "히로시마 카프", league: "NPB", rating: -0.02 },
  { code: "kobe_buffaloes", name: "고베 버팔로스", league: "NPB", rating: 0 },
  { code: "jingu_swallows", name: "진구 스왈로즈", league: "NPB", rating: -0.07 },
  { code: "chiba_marines", name: "지바 마린스", league: "NPB", rating: 0.01 },
  { code: "saitama_lions", name: "사이타마 라이온즈", league: "NPB", rating: -0.01 },
];

export const JAPAN_GROUP_LABELS = {
  CL: "센트럴 리그", PL: "퍼시픽 리그",
  farm_east: "동부지구", farm_central: "중부지구", farm_west: "서부지구",
} as const;
export type JapanGroup = keyof typeof JAPAN_GROUP_LABELS;
export const JAPAN_CONFERENCES = {
  CL: ["tokyo_giants", "osaka_tigers", "nagoya_dragons", "yokohama_baystars", "hiroshima_carp", "jingu_swallows"],
  PL: ["fukuoka_hawks", "sapporo_fighters", "sendai_eagles", "kobe_buffaloes", "chiba_marines", "saitama_lions"],
};
// NPB 공식 2026년 편성: https://npb.jp/campaign/2026/farm/
export const JAPAN_FARM_ONLY_TEAMS: TeamContent[] = [
  { code: "niigata_albirex", name: "니가타 알비렉스", league: "NPB", rating: 0 },
  { code: "shizuoka_hayate", name: "시즈오카 하야테", league: "NPB", rating: 0 },
];
export const JAPAN_FARM_TEAMS = [...JAPAN_TEAMS, ...JAPAN_FARM_ONLY_TEAMS];
export const JAPAN_FARM_GROUPS = {
  farm_east: ["sendai_eagles", "niigata_albirex", "chiba_marines", "jingu_swallows", "sapporo_fighters"],
  farm_central: ["yokohama_baystars", "tokyo_giants", "saitama_lions", "shizuoka_hayate", "nagoya_dragons"],
  farm_west: ["osaka_tigers", "kobe_buffaloes", "hiroshima_carp", "fukuoka_hawks"],
};
export function japanConferenceOf(code: string): "CL" | "PL" | undefined {
  return (["CL", "PL"] as const).find((group) => JAPAN_CONFERENCES[group].includes(code));
}
export function japanFarmGroupOf(code: string): keyof typeof JAPAN_FARM_GROUPS | undefined {
  return (["farm_east", "farm_central", "farm_west"] as const).find((group) => JAPAN_FARM_GROUPS[group].includes(code));
}

// 미국 리그는 아메리칸과 내셔널로 나뉘어 순위를 따로 매긴다
export const USA_TEAMS: TeamContent[] = [
  { code: "bronx_yankees", name: "브롱크스 양키스", league: "MLB", rating: 0.04, conference: "AL" },
  { code: "fenway_redsox", name: "펜웨이 레드삭스", league: "MLB", rating: -0.03, conference: "AL" },
  { code: "texas_astros", name: "텍사스 애스트로스", league: "MLB", rating: 0.02, conference: "AL" },
  { code: "puget_mariners", name: "퓨젯 매리너스", league: "MLB", rating: -0.01, conference: "AL" },
  { code: "ontario_bluejays", name: "온타리오 블루제이스", league: "MLB", rating: 0.02, conference: "AL" },
  { code: "hollywood_dodgers", name: "할리우드 다저스", league: "MLB", rating: 0.06, conference: "NL" },
  { code: "wrigley_cubs", name: "리글리 컵스", league: "MLB", rating: -0.01, conference: "NL" },
  { code: "queens_mets", name: "퀸즈 메츠", league: "MLB", rating: 0.01, conference: "NL" },
  { code: "bay_giants", name: "베이 자이언츠", league: "MLB", rating: -0.04, conference: "NL" },
  { code: "missouri_cardinals", name: "미주리 카디널스", league: "MLB", rating: -0.06, conference: "NL" },
  { code: "chesapeake_orioles", name: "체서피크 오리올스", league: "MLB", rating: 0.01, conference: "AL" },
  { code: "gulf_rays", name: "걸프 레이스", league: "MLB", rating: -0.03, conference: "AL" },
  { code: "liberty_phillies", name: "리버티 필리스", league: "MLB", rating: 0.05, conference: "NL" },
  { code: "allegheny_pirates", name: "앨러게니 파이리츠", league: "MLB", rating: -0.03, conference: "NL" },
];

// 대만 리그. 한국보다 수준이 조금 낮고 구단이 6개라서 3위까지 가을야구에 나간다
export const TAIWAN_TEAMS: TeamContent[] = [
  { code: "taichung_brothers", name: "타이중 브라더스", league: "CPBL", rating: 0.05 },
  { code: "tainan_lions", name: "타이난 라이온즈", league: "CPBL", rating: 0.03 },
  { code: "taoyuan_monkeys", name: "타오위안 몽키스", league: "CPBL", rating: 0 },
  { code: "newtaipei_guardians", name: "신베이 가디언스", league: "CPBL", rating: -0.01 },
  { code: "taipei_dragons", name: "타이베이 드래곤스", league: "CPBL", rating: -0.03 },
  { code: "kaohsiung_hawks", name: "가오슝 호크스", league: "CPBL", rating: -0.04 },
];

// 리그마다 구단 수가 달라도(짝수) 모든 구단이 매일 한 경기씩, 시즌 144경기를 치른다
export const LEAGUE_TEAMS: Record<LeagueCode, TeamContent[]> = {
  KBO: PRO_TEAMS,
  CPBL: TAIWAN_TEAMS,
  NPB: JAPAN_TEAMS,
  MLB: USA_TEAMS,
};

// 모든 리그의 구단
export const ALL_PRO_TEAMS: TeamContent[] = LEAGUE_CODES.flatMap((league) => LEAGUE_TEAMS[league]);

// 출신 고등학교. 야구 명문고의 실제 이름을 쓴다. 엠블럼은 학교 이름 첫 글자로 그렸고 실제 교표가 아니다
export const SCHOOLS: TeamContent[] = [
  { code: "duksu_hs", name: "덕수고", league: "HIGH_SCHOOL" },
  { code: "jangchung_hs", name: "장충고", league: "HIGH_SCHOOL" },
  { code: "hwimoon_hs", name: "휘문고", league: "HIGH_SCHOOL" },
  { code: "chungam_hs", name: "충암고", league: "HIGH_SCHOOL" },
  { code: "yusin_hs", name: "유신고", league: "HIGH_SCHOOL" },
  { code: "bukil_hs", name: "북일고", league: "HIGH_SCHOOL" },
  { code: "gwangju_il_hs", name: "광주일고", league: "HIGH_SCHOOL" },
  { code: "dongsung_hs", name: "동성고", league: "HIGH_SCHOOL" },
  { code: "kyungnam_hs", name: "경남고", league: "HIGH_SCHOOL" },
  { code: "busan_hs", name: "부산고", league: "HIGH_SCHOOL" },
  { code: "daegu_hs", name: "대구고", league: "HIGH_SCHOOL" },
  { code: "gangneung_hs", name: "강릉고", league: "HIGH_SCHOOL" },
];

export const SCHOOLS_BY_COUNTRY = { KR:SCHOOLS, JP:JAPAN_SCHOOLS };
export const ALL_SCHOOLS = [...SCHOOLS, ...JAPAN_SCHOOLS];
export function schoolCountry(code: string): CountryCode {
  return JAPAN_SCHOOLS.some((school) => school.code === code) ? "JP" : "KR";
}
export function schoolLeague(code: string): "KBO" | "NPB" {
  return schoolCountry(code) === "JP" ? "NPB" : "KBO";
}

export function findTeam(code: string): TeamContent | undefined {
  return [...ALL_PRO_TEAMS, ...FUTURES_ONLY_TEAMS, ...JAPAN_FARM_ONLY_TEAMS, ...ALL_SCHOOLS].find((team) => team.code === code);
}

export function ratingOf(teamCode: string): number {
  return findTeam(teamCode)?.rating ?? 0;
}

export function conferenceOf(teamCode: string): Conference | undefined {
  return USA_TEAMS.find((team) => team.code === teamCode)?.conference;
}

export function leagueOf(teamCode: string): LeagueCode {
  if (JAPAN_FARM_ONLY_TEAMS.some((team) => team.code === teamCode)) return "NPB";
  return LEAGUE_CODES.find((league) => LEAGUE_TEAMS[league].some((team) => team.code === teamCode)) ?? "KBO";
}

// 화면에 쓰는 구단 이름. 해외 구단은 어느 리그인지 함께 적는다
export function teamLabel(code: string): string {
  const league = leagueOf(code);
  const name = findTeam(code)?.name ?? "";
  return league === "KBO" ? name : `${name} (${LEAGUE_LABELS[league]})`;
}
