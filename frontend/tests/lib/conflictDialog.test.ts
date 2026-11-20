import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictDialog } from "@/features/account/PendingUpload";

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

const conflict = { kind: "conflict" as const, serverCareerId: 1, serverCareerName: "계정 선수", serverSave: null };
const callbacks = { resolving: false, localGame: null, onKeepServer: () => {}, onKeepLocal: () => {} };

describe("커리어 충돌 선택 잠금", () => {
  it("선택 대기 상태에서는 두 선수를 선택할 수 있다", () => {
    const html = renderToStaticMarkup(React.createElement(ConflictDialog, { ...callbacks, phase: conflict }));
    expect((html.match(/<button/g) ?? []).length).toBe(2);
    expect(html).not.toContain("disabled");
  });

  it("비동기 처리 중에는 두 선택을 모두 잠그고 진행 표시를 제공한다", () => {
    const html = renderToStaticMarkup(React.createElement(ConflictDialog, { ...callbacks, phase: conflict, resolving: true }));
    expect((html.match(/disabled=""/g) ?? []).length).toBe(2);
    expect(html).toContain("불러오는 중");
  });

  it("서버 카드 조회 중에는 resolving이 false여도 선택을 잠근다", () => {
    const phase = { kind: "loadingConflict" as const, serverCareerId: 1, serverCareerName: "계정 선수" };
    const html = renderToStaticMarkup(React.createElement(ConflictDialog, { ...callbacks, phase }));
    expect((html.match(/disabled=""/g) ?? []).length).toBe(2);
  });

  it("처리 실패 뒤 대기 상태로 돌아오면 선택을 다시 허용한다", () => {
    const html = renderToStaticMarkup(React.createElement(ConflictDialog, { ...callbacks, phase: conflict, resolving: false }));
    expect(html).not.toContain("disabled");
    expect(html).toContain("계정 선수 계속 키우기");
  });
});
