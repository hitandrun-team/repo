"use client";

import Link from "next/link";
import { ENGINE_VERSION, RULES_VERSION } from "@/engine";
import { SAVE_VERSION } from "@/storage/migrate";
import { useGame } from "@/store/GameProvider";
import { HomeHero } from "./HomeHero";
import { AccountPanel, CareerPanel, ExploreGrid, LeagueTicker, NewsPanel, StatsPanel } from "./HomeSections";
import home from "./home.module.css";

// 첫 화면. 위에서부터 경기장(시작·이어하기) → 내 커리어 → 기록 보존 → 오늘의 리그 → 숫자 → 둘러보기 → 소식 → 맨 아래
export function HomeScreen() {
  const { store } = useGame();
  const { game } = store;

  return (
    <>
      <HomeHero />
      {store.ready && game?.careerStatus === "active" && <CareerPanel game={game} />}
      {store.ready && <AccountPanel />}
      <LeagueTicker />
      {store.ready && <StatsPanel game={game?.careerStatus === "active" ? game : null} />}
      <ExploreGrid />
      <NewsPanel />
      <footer className={home.footer}>
        <nav className={home.footerLinks} aria-label="바로 가기">
          <Link href="/guide">게임 가이드</Link>
          <Link href="/guide#news">업데이트 소식</Link>
          <Link href="/settings">설정</Link>
        </nav>
        <p>히트앤런 · 야구 선수 커리어 시뮬레이션</p>
        <p>등장하는 구단은 한국·대만·일본·미국의 실제 프로야구 구단을 참고해 만들었어요.</p>
        <p>
          엔진 {ENGINE_VERSION} · 게임 규칙 {RULES_VERSION} · 세이브 형식 v{SAVE_VERSION}
        </p>
      </footer>
    </>
  );
}
