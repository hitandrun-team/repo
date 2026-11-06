// 가상 구단과 출신 학교. 실제 구단·학교 이름은 쓰지 않는다.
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
  { code: "seoul_comets", name: "서울 코메츠", league: "KBO" },
  { code: "incheon_waves", name: "인천 웨이브스", league: "KBO" },
  { code: "suwon_irons", name: "수원 아이언스", league: "KBO" },
  { code: "daejeon_racers", name: "대전 레이서스", league: "KBO" },
  { code: "gwangju_sunrise", name: "광주 선라이즈", league: "KBO" },
  { code: "daegu_blaze", name: "대구 블레이즈", league: "KBO" },
  { code: "busan_oceans", name: "부산 오션스", league: "KBO" },
  { code: "changwon_forges", name: "창원 포지스", league: "KBO" },
  { code: "cheongju_pulse", name: "청주 펄스", league: "KBO" },
  { code: "jeju_tide", name: "제주 타이드", league: "KBO" },
];

// 해외 구단도 가상 구단이다. 실제 구단과 겹치지 않는 별명을 쓴다
export const JAPAN_TEAMS: TeamContent[] = [
  { code: "tokyo_blooms", name: "도쿄 블룸스", league: "NPB" },
  { code: "osaka_flares", name: "오사카 플레어스", league: "NPB" },
  { code: "nagoya_steamers", name: "나고야 스티머스", league: "NPB" },
  { code: "yokohama_harbors", name: "요코하마 하버스", league: "NPB" },
  { code: "fukuoka_gales", name: "후쿠오카 게일스", league: "NPB" },
  { code: "sapporo_snows", name: "삿포로 스노우즈", league: "NPB" },
  { code: "sendai_maples", name: "센다이 메이플스", league: "NPB" },
  { code: "hiroshima_cranes", name: "히로시마 크레인스", league: "NPB" },
  { code: "kobe_anchors", name: "고베 앵커스", league: "NPB" },
  { code: "kyoto_lanterns", name: "교토 랜턴스", league: "NPB" },
];

export const USA_TEAMS: TeamContent[] = [
  { code: "newyork_skylines", name: "뉴욕 스카이라인스", league: "MLB" },
  { code: "boston_freedoms", name: "보스턴 프리덤스", league: "MLB" },
  { code: "chicago_gusts", name: "시카고 거스츠", league: "MLB" },
  { code: "losangeles_surf", name: "로스앤젤레스 서프", league: "MLB" },
  { code: "seattle_cascades", name: "시애틀 캐스케이즈", league: "MLB" },
  { code: "houston_orbits", name: "휴스턴 오비츠", league: "MLB" },
  { code: "atlanta_peaches", name: "애틀랜타 피치스", league: "MLB" },
  { code: "denver_summits", name: "덴버 서미츠", league: "MLB" },
  { code: "miami_corals", name: "마이애미 코랄스", league: "MLB" },
  { code: "sanfrancisco_fogs", name: "샌프란시스코 포그스", league: "MLB" },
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
