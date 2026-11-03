// 가상 구단과 출신 학교. 실제 구단·학교 이름은 쓰지 않는다.
// ERD에서는 학교도 teams 테이블에 들어간다. code는 바뀌지 않는 식별자다 (FE.md 💬E6).

export type TeamContent = {
  code: string;
  name: string;
  league: "KBO" | "HIGH_SCHOOL";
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
  return [...PRO_TEAMS, ...SCHOOLS].find((team) => team.code === code);
}
