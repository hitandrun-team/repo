// 홈 화면과 게임 가이드의 "업데이트 소식". 새 기능을 main에 합칠 때 맨 위에 한 줄씩 더한다 (최신순)

export type NewsKind = "update" | "notice";

export const NEWS_KIND_LABELS: Record<NewsKind, string> = {
  update: "업데이트",
  notice: "공지",
};

export type NewsItem = {
  // YYYY-MM-DD
  date: string;
  kind: NewsKind;
  title: string;
  summary: string;
};

export const NEWS: NewsItem[] = [
  {
    date: "2026-11-10",
    kind: "update",
    title: "기록지처럼 새로 단장했어요",
    summary: "크림색 종이와 남색 잉크로 색을 바꾸고, 홈 첫 칸에 내 선수의 기록지 한 장을 두었어요. 다이아몬드의 빨간 실밥이 이번 시즌이 얼마나 지났는지 보여 줘요.",
  },
  {
    date: "2026-11-10",
    kind: "update",
    title: "은퇴 선수로 꾸리는 내 구단",
    summary: "로그인한 계정에 남은 은퇴 선수들로 라인업 9자리와 투수진 9자리를 꾸리고, 구단 이름과 색을 정할 수 있어요. 서버 준비가 끝나면 쓸 수 있어요.",
  },
  {
    date: "2026-11-09",
    kind: "notice",
    title: "계정에 커리어를 남기는 기능을 준비하고 있어요",
    summary: "구글 계정으로 로그인하면 커리어와 은퇴 기록을 서버에 보존하는 기능을 시험하고 있어요. 지금은 이 브라우저에 저장돼요.",
  },
  {
    date: "2026-11-09",
    kind: "update",
    title: "고3 전국 대회와 신인 드래프트",
    summary: "새 선수는 만 17세 고3으로 시작해 황금사자기·청룡기·대통령배·봉황대기를 치르고, 성적에 따라 드래프트 순위와 계약금이 정해져요.",
  },
  {
    date: "2026-11-09",
    kind: "update",
    title: "타이틀은 이제 리그 1위와의 경쟁",
    summary: "홈런왕·타격왕 같은 타이틀은 시즌마다 정해지는 경쟁자 기록과 겨뤄요. 시즌 결산에서 내 기록과 경쟁자 기록을 함께 보여 줘요.",
  },
  {
    date: "2026-11-09",
    kind: "update",
    title: "은퇴하면 커리어 카드가 나와요",
    summary: "은퇴한 선수의 기록을 한 장의 카드로 정리해요. 최고 OVR과 수상에 따라 레전드·올스타·베테랑·프로 테두리가 달라져요.",
  },
  {
    date: "2026-11-08",
    kind: "update",
    title: "구단 실력이 순위표에 반영돼요",
    summary: "구단마다 실력 차이가 생겨 순위표가 더 현실적으로 움직여요. 이적 제안에는 그 구단의 지난 시즌 순위와 팀 평균 OVR이 함께 나와요.",
  },
  {
    date: "2026-11-07",
    kind: "update",
    title: "미국 리그와 월드시리즈",
    summary: "미국 리그는 아메리칸·내셔널 리그로 나뉘어 순위를 다투고, 가을에는 월드시리즈가 열려요. 한국에서 미국으로 바로 가는 제안도 생겼어요.",
  },
  {
    date: "2026-11-07",
    kind: "update",
    title: "출신 고등학교를 고를 수 있어요",
    summary: "선수를 만들 때 출신 학교를 직접 고르고, 구단과 학교마다 고유 색의 엠블럼이 생겼어요.",
  },
];
