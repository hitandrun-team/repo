import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamScreen } from "@/features/team/TeamScreen";
import { TeamWelcome } from "@/features/team/TeamWelcome";

const mocks = vi.hoisted(() => ({
  session: null as null | { userId: number; nickname: string; accessToken: string; refreshToken: string },
  load: { status: "loading" } as Record<string, unknown>,
  retired: vi.fn(),
}));

vi.mock("@/store/session", () => ({ useSession: () => mocks.session, saveSession: vi.fn(), expireSession: vi.fn() }));
vi.mock("@/storage/remote", () => ({
  serverClient: () => ({ baseUrl: "http://example.test", userId: 7, accessToken: null }),
  withSession: (client: object, session: { userId: number }) => ({ ...client, userId: session.userId }),
}));
vi.mock("@/features/account/login", () => ({ loginAvailable: () => true, beginGoogleLogin: vi.fn() }));
vi.mock("@/features/career/CareerCard", () => ({ CareerCard: () => null }));
vi.mock("@/features/team/useRetiredPlayers", () => ({ useRetiredPlayers: () => {
  mocks.retired();
  return { load: mocks.load, reload: vi.fn() };
} }));

beforeEach(() => {
  // Vitest는 Next의 JSX 변환을 거치지 않으므로 정적 렌더링에 React를 제공한다.
  vi.stubGlobal("React", React);
  mocks.session = null;
  mocks.retired.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("내 구단 진입 상태", () => {
  it("개발용 사용자 번호가 있어도 비로그인 방문자는 선수 조회 없이 미리보기를 본다", () => {
    const html = renderToStaticMarkup(React.createElement(TeamScreen));
    expect(mocks.retired).not.toHaveBeenCalled();
    expect(html).toContain("구글로 로그인하고 구단 만들기");
    expect(html).toContain("실제 명단은 계정의 은퇴 선수로 채워요");
    expect((html.match(/배치 미리보기/g) ?? []).length).toBe(10);
  });

  it("계정 세션이 남아 있어도 인증 만료 시 재로그인과 구단 소개를 함께 제공한다", () => {
    mocks.session = { userId: 1, nickname: "테스트", accessToken: "expired", refreshToken: "expired" };
    mocks.load = { status: "error", message: "로그인이 필요해요.", authRequired: true };
    const html = renderToStaticMarkup(React.createElement(TeamScreen));
    expect(html).toContain("계정 연결을 다시 확인해 주세요");
    expect(html).toContain("구글로 로그인하고 구단 만들기");
    expect(html).toContain("한 명의 커리어가, 하나의 구단으로");
  });

  it("일반 조회 오류는 재로그인으로 오인하지 않고 재시도와 미리보기를 제공한다", () => {
    mocks.session = { userId: 1, nickname: "테스트", accessToken: "token", refreshToken: "refresh" };
    mocks.load = { status: "error", message: "서버에 연결하지 못했어요.", authRequired: false };
    const html = renderToStaticMarkup(React.createElement(TeamScreen));
    expect(html).toContain("서버에 연결하지 못했어요");
    expect(html).toContain("다시 불러오기");
    expect(html).not.toContain("구글로 로그인하고 구단 만들기");
    expect(html).toContain("우리 팀의 다음 라인업");
  });

  it("은퇴 선수 없음·오프라인에서도 실제 명단처럼 꾸미지 않고 다음 행동을 안내한다", () => {
    for (const mode of ["empty", "offline"] as const) {
      const html = renderToStaticMarkup(React.createElement(TeamWelcome, { mode }));
      expect(html).toContain('href="/play"');
      expect(html).toContain("그림 속 선수는 예시예요");
      expect(html).not.toContain("구글로 로그인하고 구단 만들기");
    }
  });
});
