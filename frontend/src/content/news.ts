// 홈 화면과 게임 가이드의 "업데이트 소식". 새 기능을 main에 합칠 때 맨 위에 한 줄씩 더한다 (최신순)

export type NewsKind = "update" | "notice";

export const NEWS_KIND_LABELS: Record<NewsKind, string> = {
  update: "업데이트",
  notice: "공지",
};

export type NewsItem = {
  // 상세 페이지 주소(/news/<slug>)에 쓴다. 소문자·숫자·하이픈만
  slug: string;
  // YYYY-MM-DD
  date: string;
  kind: NewsKind;
  title: string;
  // 목록에 보이는 한두 문장
  summary: string;
  // 상세 페이지 본문. 소제목과 문단 묶음
  body: { heading: string; text: string }[];
};

export const NEWS: NewsItem[] = [
  {
    slug: "1-0",
    date: "2026-12-08",
    kind: "update",
    title: "히트앤런 1.0 릴리즈",
    summary: "고교 3학년 신인으로 시작해 프로 입단, 한국·일본·대만·미국 리그 이적, 은퇴까지 한 선수의 야구 인생을 키우는 커리어 게임이 정식으로 문을 열어요.",
    body: [
      {
        heading: "한 선수의 야구 인생을 키워요",
        text: "이름, 타자·투수, 포지션, 출신 고등학교, 외형을 정해 선수를 만들어요. 고3으로 시작해 전국 대회를 치르고, 신인 드래프트에서 지명을 받아 프로에 입단해요.",
      },
      {
        heading: "시즌마다 이어지는 선택",
        text: "훈련과 이벤트에서 고른 답에 따라 능력치와 상태가 달라지고, 무리하면 부상으로 경기에 빠질 수도 있어요. 시즌 결산에서 순위, 수상, 연봉을 정리해요.",
      },
      {
        heading: "리그를 넘나드는 이적",
        text: "한국 리그에서 시작해 실력이 쌓이면 일본·미국 리그에서 제안이 와요. 나이가 들어 자리를 잃어도 대만 리그가 기회를 줘요. 미국에서는 월드시리즈도 열려요.",
      },
      {
        heading: "병역과 국가대표, 올스타",
        text: "올스타전에 출전하고, 국가대표에 선발되고, 한국 선수는 병역까지 거쳐요.",
      },
      {
        heading: "은퇴와 커리어 카드",
        text: "언제든 스스로 은퇴할 수 있고, 일정 나이가 되면 구단이 은퇴를 권해요. 은퇴하면 기록이 커리어 카드로 정리되고 이미지로 저장할 수 있어요.",
      },
      {
        heading: "내 구단과 랭킹",
        text: "로그인하면 은퇴한 선수들이 계정에 남아요. 내 구단에서 구단 이름과 색, 엠블럼을 정하고 야구장 자리마다 선수를 세워요. 랭킹에서는 메이저리그 MVP, 최고 OVR, 은퇴 가치로 줄 세워 볼 수 있어요.",
      },
      {
        heading: "알아 두세요",
        text: "로그인하지 않으면 기록은 이 브라우저에만 저장돼요. 내 구단은 선수를 모으고 배치하는 공간이고, 구단 간 경기는 진행하지 않아요.",
      },
    ],
  },
];

export function findNews(slug: string): NewsItem | undefined {
  return NEWS.find((item) => item.slug === slug);
}
