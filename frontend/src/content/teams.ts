// 구단과 출신 학교. 구단은 친숙하도록 실제 구단의 별명을 쓰고 앞의 이름만 지명으로 바꾼다. 로고는 쓰지 않는다.
// ERD에서는 학교도 teams 테이블에 들어간다. code는 바뀌지 않는 식별자다 (FE.md 💬E6).

// 리그 코드는 ERD의 teams.league 값과 같다. 화면에는 LEAGUE_LABELS만 보여 준다
export const LEAGUE_CODES = ["KBO", "NPB", "MLB"] as const;
export type LeagueCode = (typeof LEAGUE_CODES)[number];

export const LEAGUE_LABELS: Record<LeagueCode, string> = {
  KBO: "한국 리그",
  NPB: "일본 리그",
  MLB: "미국 리그",
};

export type TeamContent = {
  code: string;
  name: string;
  league: LeagueCode | "HIGH_SCHOOL";
};

export const PRO_TEAMS: TeamContent[] = [
  { code: "seoul_twins", name: "서울 트윈스", league: "KBO" },
  { code: "incheon_landers", name: "인천 랜더스", league: "KBO" },
  { code: "suwon_wiz", name: "수원 위즈", league: "KBO" },
  { code: "daejeon_eagles", name: "대전 이글스", league: "KBO" },
  { code: "gwangju_tigers", name: "광주 타이거즈", league: "KBO" },
  { code: "daegu_lions", name: "대구 라이온즈", league: "KBO" },
  { code: "busan_giants", name: "부산 자이언츠", league: "KBO" },
  { code: "changwon_dinos", name: "창원 다이노스", league: "KBO" },
  { code: "gocheok_heroes", name: "고척 히어로즈", league: "KBO" },
  { code: "jamsil_bears", name: "잠실 베어스", league: "KBO" },
];

// 해외 구단도 같은 방식이다
export const JAPAN_TEAMS: TeamContent[] = [
  { code: "tokyo_giants", name: "도쿄 자이언츠", league: "NPB" },
  { code: "osaka_tigers", name: "오사카 타이거스", league: "NPB" },
  { code: "nagoya_dragons", name: "나고야 드래곤즈", league: "NPB" },
  { code: "yokohama_baystars", name: "요코하마 베이스타즈", league: "NPB" },
  { code: "fukuoka_hawks", name: "후쿠오카 호크스", league: "NPB" },
  { code: "sapporo_fighters", name: "삿포로 파이터즈", league: "NPB" },
  { code: "sendai_eagles", name: "센다이 이글스", league: "NPB" },
  { code: "hiroshima_carp", name: "히로시마 카프", league: "NPB" },
  { code: "kobe_buffaloes", name: "고베 버팔로스", league: "NPB" },
  { code: "jingu_swallows", name: "진구 스왈로즈", league: "NPB" },
];

export const USA_TEAMS: TeamContent[] = [
  { code: "bronx_yankees", name: "브롱크스 양키스", league: "MLB" },
  { code: "fenway_redsox", name: "펜웨이 레드삭스", league: "MLB" },
  { code: "wrigley_cubs", name: "리글리 컵스", league: "MLB" },
  { code: "hollywood_dodgers", name: "할리우드 다저스", league: "MLB" },
  { code: "california_padres", name: "캘리포니아 파드리스", league: "MLB" },
  { code: "texas_astros", name: "텍사스 애스트로스", league: "MLB" },
  { code: "georgia_braves", name: "조지아 브레이브스", league: "MLB" },
  { code: "missouri_cardinals", name: "미주리 카디널스", league: "MLB" },
  { code: "queens_mets", name: "퀸즈 메츠", league: "MLB" },
  { code: "bay_giants", name: "베이 자이언츠", league: "MLB" },
];

// 리그마다 구단이 10개라서 같은 144경기 일정을 그대로 쓴다
export const LEAGUE_TEAMS: Record<LeagueCode, TeamContent[]> = {
  KBO: PRO_TEAMS,
  NPB: JAPAN_TEAMS,
  MLB: USA_TEAMS,
};

export const SCHOOLS: TeamContent[] = [
  { code: "hanbit_hs", name: "한빛고", league: "HIGH_SCHOOL" },
  { code: "cheongsol_hs", name: "청솔고", league: "HIGH_SCHOOL" },
  { code: "saesol_hs", name: "새솔고", league: "HIGH_SCHOOL" },
  { code: "pureun_hs", name: "푸른고", league: "HIGH_SCHOOL" },
  { code: "daon_hs", name: "다온고", league: "HIGH_SCHOOL" },
  { code: "haeoreum_hs", name: "해오름고", league: "HIGH_SCHOOL" },
  { code: "garam_hs", name: "가람고", league: "HIGH_SCHOOL" },
  { code: "neulbom_hs", name: "늘봄고", league: "HIGH_SCHOOL" },
];

export function findTeam(code: string): TeamContent | undefined {
  return [...PRO_TEAMS, ...JAPAN_TEAMS, ...USA_TEAMS, ...SCHOOLS].find((team) => team.code === code);
}

export function leagueOf(teamCode: string): LeagueCode {
  return LEAGUE_CODES.find((league) => LEAGUE_TEAMS[league].some((team) => team.code === teamCode)) ?? "KBO";
}

// 화면에 쓰는 구단 이름. 해외 구단은 어느 리그인지 함께 적는다
export function teamLabel(code: string): string {
  const league = leagueOf(code);
  const name = findTeam(code)?.name ?? "";
  return league === "KBO" ? name : `${name} (${LEAGUE_LABELS[league]})`;
}
