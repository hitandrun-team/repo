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
    date: "2026-12-08",
    kind: "update",
    title: "히트앤런 1.0 릴리즈",
    summary: "고교 3학년 신인으로 시작해 전국 대회와 드래프트를 거쳐 프로에 입단하고, 한국·일본·대만·미국 리그를 오가며 은퇴할 때까지 한 선수의 야구 인생을 키우는 커리어 게임이에요. 시즌마다 수상과 이적, 올스타전과 국가대표, 병역까지 이어지고, 은퇴하면 커리어 카드가 나와요. 은퇴한 선수들은 내 구단에 모아 야구장 자리에 세우고, 랭킹에서 겨뤄 볼 수 있어요.",
  },
];
