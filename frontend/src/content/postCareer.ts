// 은퇴 후 진로와 에필로그 문장 (FE.md 💬G39). 진로는 사용자가 고르고, 문장은 진로별 풀에서 시드로 뽑는다.
// 에필로그는 은퇴 뒤의 가상 이야기다. 실제 커리어 기록(lib/epilogue.ts의 facts)과 화면에서 나눠 보여 준다.
// 선수를 놀리기보다 애정이 느껴지는 유머로 쓴다. {name}·{team}·{firstTeam}은 실제 기록으로 채운다

export const POST_CAREER_PATHS = [
  "youtuber",
  "entertainer",
  "manager",
  "coach",
  "youth_coach",
  "commentator",
  "academy",
  "front_office",
  "farmer",
] as const;
export type PostCareerPath = (typeof POST_CAREER_PATHS)[number];

// 에필로그 문장이 붙는 조건. 실제 커리어에서 계산한다 (lib/epilogue.ts)
export type EpilogueCondition = "champion" | "mvp" | "stolen_base_king" | "home_run_king" | "abroad" | "many_teams" | "batter" | "pitcher" | "one_team";

export type EpilogueLine = { text: string; when?: EpilogueCondition };

// scene: 진로 팝업의 픽셀 장면 (features/career/PostCareer.tsx)
export type PostCareerContent = { code: PostCareerPath; label: string; card: string; scene: string; lines: EpilogueLine[] };

export const POST_CAREER: PostCareerContent[] = [
  {
    code: "youtuber",
    label: "유튜버",
    card: "은퇴 후 유튜버",
    scene: "촬영 시작",
    lines: [
      { text: "은퇴 후 야구 채널을 시작해 구독자 100만 명을 달성했다. 가장 인기 있는 영상은 배트 리뷰였다." },
      { text: "첫 영상 제목은 '{name}입니다, 안녕하세요'였다. 조회수 대부분은 본인이었다는 소문이 있다." },
      { text: "편집자를 세 번 바꾼 끝에 자막 맞춤법이 안정됐다. 댓글창은 여전히 응원으로 가득하다." },
      { text: "'MVP가 직접 알려 주는 타격 자세' 영상은 아직도 조회수가 오른다. 댓글 절반은 '그때 그 시즌 기억나요'다.", when: "mvp" },
      { text: "해외 생활 브이로그가 의외의 인기를 끌었다. 가장 많이 본 장면은 마트에서 김치를 찾는 장면이었다.", when: "abroad" },
    ],
  },
  {
    code: "entertainer",
    label: "예능인",
    card: "은퇴 후 예능인",
    scene: "녹화 중",
    lines: [
      { text: "예능에 나가 '야구보다 리액션이 더 어렵다'는 명언을 남겼다." },
      { text: "현역 때는 도루왕, 은퇴 후에는 방송국 구내식당 줄 서기왕이 되었다.", when: "stolen_base_king" },
      { text: "운동회 특집에서 전력 질주하다 PD에게 '조금만 살살'이라는 부탁을 들었다." },
      { text: "홈런왕 출신답게 볼링 특집에서 스트라이크 대신 레인 밖 홈런을 쳤다.", when: "home_run_king" },
    ],
  },
  {
    code: "manager",
    label: "감독",
    card: "은퇴 후 감독",
    scene: "더그아웃 지휘",
    lines: [
      { text: "친정팀 {firstTeam} 감독으로 돌아와 우승을 이끌었다. 우승 인터뷰보다 샴페인 피하는 모습이 더 유명해졌다.", when: "one_team" },
      { text: "작전 사인이 너무 복잡해서 선수들이 사인을 외우는 연습부터 했다." },
      { text: "우승을 아는 감독이라는 말을 들었다. 본인은 '선수 때가 더 쉬웠다'고 털어놨다.", when: "champion" },
      { text: "투수 교체 때마다 마운드까지 천천히 걸어가 생각할 시간을 벌었다. 팬들은 그 걸음을 '숙고 산책'이라 불렀다." },
    ],
  },
  {
    code: "coach",
    label: "프로팀 코치",
    card: "은퇴 후 코치 생활",
    scene: "훈련 지도",
    lines: [
      { text: "'공을 끝까지 봐라'는 말로 유명해졌다. 선수들은 이미 공이 포수 미트에 들어갔다고 항의했다.", when: "batter" },
      { text: "불펜 코치로 '어깨는 소모품'이라는 말을 하루 열 번씩 했다. 본인 어깨도 아직 아프다.", when: "pitcher" },
      { text: "타격 훈련 때 시범을 보이다 담장을 넘겨 버려서 선수들의 의욕이 오히려 꺾였다." },
      { text: "{team} 시절 동료들이 상대 팀 코치로 만나면 경기 전 인사가 10분씩 걸렸다.", when: "many_teams" },
    ],
  },
  {
    code: "youth_coach",
    label: "유소년 코치",
    card: "은퇴 후 유소년 코치",
    scene: "어린이 야구 교실",
    lines: [
      { text: "즐기는 야구를 가르쳤다. 연습경기 판정에는 누구보다 진지했다." },
      { text: "아이들이 가장 좋아한 훈련은 코치님 사인회였다." },
      { text: "제자 한 명이 프로에 입단하던 날, 기자회견장 맨 뒤에서 몰래 박수를 쳤다." },
    ],
  },
  {
    code: "commentator",
    label: "해설위원",
    card: "은퇴 후 해설위원",
    scene: "중계석",
    lines: [
      { text: "홈런 예측 영상으로 화제가 됐다. 빗나간 예측 83개는 편집되었다." },
      { text: "'저 상황에서는 저도 저렇게 쳤을 겁니다'가 유행어가 됐다." },
      { text: "해외 리그 중계 때는 현지 구장 맛집 정보까지 알려 줘서 시청률이 올랐다.", when: "abroad" },
      { text: "우승 경험담을 꺼낼 때마다 캐스터가 '또 그 얘기냐'며 웃었다.", when: "champion" },
    ],
  },
  {
    code: "academy",
    label: "야구 아카데미 운영",
    card: "은퇴 후 아카데미 원장",
    scene: "아카데미 개원",
    lines: [
      { text: "수강생보다 학부모에게 사인 요청을 더 많이 받았다." },
      { text: "아카데미 이름을 등번호로 지었다가, 전화번호 같다는 문의를 자주 받았다." },
      { text: "주말 반은 늘 대기 명단이 길었다. 원장님이 직접 공을 던져 주는 날이라서였다." },
    ],
  },
  {
    code: "front_office",
    label: "구단 프런트",
    card: "은퇴 후 구단 프런트",
    scene: "협상 테이블",
    lines: [
      { text: "연봉 협상을 맡은 뒤 선수 시절 자신의 요구액을 보고 처음으로 구단을 이해했다." },
      { text: "스카우트 회의에서 '이 선수, 저 어릴 때랑 닮았어요'만 반복해 회의가 길어졌다." },
      { text: "여러 구단을 거친 경험 덕에 트레이드 협상에서 모든 단장과 이미 아는 사이였다.", when: "many_teams" },
    ],
  },
  {
    code: "farmer",
    label: "귀농",
    card: "은퇴 후 귀농",
    scene: "밭 갈기",
    lines: [
      { text: "고향에서 사과 농사를 시작했다. 과수원 이름은 '홈런 과수원'이다." },
      { text: "수확철에는 사과를 한 손으로 잡아 바구니에 던져 넣는다. 정확도는 현역 때보다 높다." },
      { text: "트랙터 운전도 도루하듯 출발이 빨랐다.", when: "stolen_base_king" },
    ],
  },
];

export function findPostCareer(code: string): PostCareerContent | undefined {
  return POST_CAREER.find((path) => path.code === code);
}
