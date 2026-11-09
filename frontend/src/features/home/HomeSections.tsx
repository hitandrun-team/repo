"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BUST_CROP, PlayerAvatar } from "@/components/PlayerAvatar";
import { TeamName } from "@/components/TeamName";
import { findAward } from "@/content/awards";
import { SCHOOL_PHASE_LABELS, findTournament } from "@/content/highSchool";
import { LEVEL_LABELS, PHASE_LABELS, POSITION_LABELS } from "@/content/labels";
import { ALL_PRO_TEAMS, LEAGUE_CODES, LEAGUE_LABELS } from "@/content/teams";
import { NEWS, NEWS_KIND_LABELS } from "@/content/news";
import { PHASES, isHighSchool, type GameState } from "@/engine";
import { beginGoogleLogin, loginAvailable } from "@/features/account/login";
import { CARD_TIER_LABELS, cardTier, summarizeCareer } from "@/lib/careerCard";
import { specOfPlayer } from "@/lib/character/avatar";
import { useReducedMotion } from "@/lib/motion";
import { careerTiles, gameTiles } from "@/lib/homeStats";
import { LEAGUE_NEWS_LABELS, leagueNews, todayKey, type LeagueNews } from "@/lib/leagueNews";
import { serverClient } from "@/storage/remote";
import { useGame } from "@/store/GameProvider";
import { useSession } from "@/store/session";
import home from "./home.module.css";

// 화면을 만들 때(서버)는 false, 브라우저에서는 true. 날짜처럼 기기마다 다른 값은 브라우저에서만 그린다
const noop = () => () => {};
function useInBrowser(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}


// ── 내 커리어 ──

function seasonProgress(game: GameState): { label: string; current: string; percent: number } {
  const index = PHASES.indexOf(game.phase);
  const percent = Math.round(((index + 1) / PHASES.length) * 100);
  if (isHighSchool(game)) return { label: "고3 시즌", current: SCHOOL_PHASE_LABELS[game.phase], percent };
  return { label: `${game.year}년 시즌`, current: PHASE_LABELS[game.phase], percent };
}

export function CareerPanel({ game }: { game: GameState }) {
  const { deleteCareer } = useGame();
  const router = useRouter();
  const retired = game.careerStatus === "retired";
  const summary = game.history.length > 0 ? summarizeCareer(game.history) : null;
  const progress = seasonProgress(game);

  function startNewCareer() {
    if (!window.confirm("지금 커리어를 지우고 새 선수를 만들까요? 되돌릴 수 없어요.")) return;
    deleteCareer();
    router.push("/create");
  }

  return (
    <section className={`${home.panel} ${home.rise}`} aria-labelledby="home-career-title">
      <div className={home.panelHead}>
        <span className={home.overline}>{retired ? "은퇴한 커리어" : "내 커리어"}</span>
        <Link href="/career" className={home.more}>
          커리어 기록 →
        </Link>
      </div>
      <div className={home.career}>
        <PlayerAvatar spec={specOfPlayer(game.player)} crop={BUST_CROP} className={home.bust} />
        <div>
          <h2 id="home-career-title" className={home.careerName}>
            {game.player.name}
          </h2>
          <p className={home.careerMeta}>
            {POSITION_LABELS[game.player.position]} · <TeamName code={game.teamCode} withLeague />
            {!isHighSchool(game) && ` · ${LEVEL_LABELS[game.level]}`} · 만 {game.age}세
          </p>
        </div>
        <div className={home.ovr}>
          <span>OVR</span>
          <strong>{game.ovr}</strong>
        </div>
      </div>

      {retired && summary ? (
        <div className={home.careerFoot}>
          <span>
            <span className={home.tier}>{CARD_TIER_LABELS[cardTier(summary)]}</span> {summary.firstYear}~{summary.lastYear} ·{" "}
            {summary.seasons}시즌 · 최고 OVR {summary.bestOvr}
          </span>
        </div>
      ) : (
        <div className={home.progress}>
          <div className={home.progressHead}>
            <span>
              {progress.label} · <strong>{progress.current}</strong>
            </span>
            <span>{game.history.length > 0 ? `프로 ${game.history.length + 1}년차` : isHighSchool(game) ? "프로 입단 전" : "프로 1년차"}</span>
          </div>
          <div
            className={home.track}
            role="progressbar"
            aria-label={`${progress.label} 진행`}
            aria-valuenow={progress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className={home.fill} style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      )}
      <div className={home.careerFoot}>
        <span />
        <button type="button" className={home.textButton} onClick={startNewCareer}>
          새 선수 만들기
        </button>
      </div>
    </section>
  );
}

// ── 기록 보존 (서버가 있는 빌드에서만) ──

export function AccountPanel() {
  const { store } = useGame();
  const session = useSession();
  const [server] = useState(() => serverClient() !== null);
  const [canLogin] = useState(loginAvailable);
  const [error, setError] = useState<string | null>(null);
  if (!server) return null;

  if (session) {
    return (
      <section className={`${home.panel} ${home.account}`}>
        <div className={home.accountText}>
          <span className={home.overline}>기록 보존</span>
          <strong>{session.nickname} 계정에 연결돼 있어요</strong>
          <p>은퇴한 뒤에도 커리어 기록이 계정에 남아요.</p>
        </div>
        <Link href="/settings" className={home.accountLink}>
          계정과 서버 저장
        </Link>
      </section>
    );
  }

  return (
    <section className={`${home.panel} ${home.account}`}>
      <div className={home.accountText}>
        <span className={home.overline}>기록 보존</span>
        <strong>로그인하면 커리어가 계정에 남아요</strong>
        <p>
          {store.game ? "지금 커리어는 이 브라우저에만 저장돼요. 로그인하면 계정으로 옮겨요." : "기기를 바꾸거나 방문 기록을 지워도 이어 할 수 있어요."}
        </p>
        {error && <p>{error}</p>}
      </div>
      {canLogin ? (
        <button type="button" className={home.accountButton} onClick={() => setError(beginGoogleLogin("/"))}>
          구글로 로그인
        </button>
      ) : (
        <Link href="/settings" className={home.accountLink}>
          로그인 안내
        </Link>
      )}
    </section>
  );
}

// ── 오늘의 리그 ──

const TICK_MS = 4500;

function NewsLine({ news }: { news: LeagueNews }) {
  switch (news.kind) {
    case "transfer":
      return (
        <>
          <strong>{news.player}</strong> <span className={home.tickerMuted}>({news.age}세)</span> <TeamName code={news.from} /> →{" "}
          <TeamName code={news.to} withLeague />
        </>
      );
    case "award":
      return (
        <>
          <strong>{news.player}</strong> <TeamName code={news.team} /> · {findAward(news.award)?.name}
        </>
      );
    case "milestone":
      return (
        <>
          <strong>{news.player}</strong> <TeamName code={news.team} withLeague /> · {news.text} 달성
        </>
      );
    case "draft":
      return (
        <>
          <strong>{news.player}</strong> <TeamName code={news.school} /> → <TeamName code={news.team} /> · 1라운드 {news.overall}순위 지명
        </>
      );
    case "tournament":
      return (
        <>
          <TeamName code={news.school} /> · {findTournament(news.tournament)?.name} 우승
        </>
      );
    case "retire":
      return (
        <>
          <strong>{news.player}</strong> <TeamName code={news.team} withLeague /> · {news.seasons}시즌 끝에 은퇴
        </>
      );
  }
}

export function LeagueTicker() {
  const inBrowser = useInBrowser();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotion = useReducedMotion();
  const items = inBrowser ? leagueNews(todayKey()) : [];
  const stopped = paused || reducedMotion;

  useEffect(() => {
    if (stopped) return;
    const timer = setInterval(() => setIndex((value) => value + 1), TICK_MS);
    return () => clearInterval(timer);
  }, [stopped]);

  const news = items.length > 0 ? items[index % items.length] : null;

  return (
    <section className={home.ticker} aria-label="오늘의 리그 소식 (가상 리그)">
      <span className={home.tickerLabel}>오늘의 리그</span>
      {news && (
        <>
          <span className={home.tickerKind}>{LEAGUE_NEWS_LABELS[news.kind]}</span>
          <p key={index} className={home.tickerLine}>
            <NewsLine news={news} />
          </p>
          {/* 움직임을 줄이는 설정이면 저절로 넘기지 않고 버튼으로 넘긴다 */}
          <button
            type="button"
            className={home.pause}
            onClick={() => (reducedMotion ? setIndex((value) => value + 1) : setPaused((value) => !value))}
            aria-label={reducedMotion ? "다음 소식" : paused ? "소식 넘기기 다시 시작" : "소식 넘기기 멈춤"}
          >
            {reducedMotion ? "›" : paused ? "▶" : "❚❚"}
          </button>
        </>
      )}
    </section>
  );
}

// ── 숫자 칸 ──

export function StatsPanel({ game }: { game: GameState | null }) {
  const pro = game && game.history.length > 0;
  const tiles = pro ? careerTiles(game) : gameTiles();
  return (
    <section className={`${home.panel} ${home.rise}`} aria-labelledby="home-stats-title">
      <div className={home.panelHead}>
        <h2 id="home-stats-title" className={home.panelTitle}>
          {pro ? `${game.player.name} 선수의 통산 기록` : "히트앤런에는 이만큼 있어요"}
        </h2>
      </div>
      <ul className={home.tiles}>
        {tiles.map((tile) => (
          <li key={tile.label} className={home.tile}>
            <strong>{tile.value.toLocaleString("ko-KR")}</strong>
            <span>{tile.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── 둘러보기 ──

const EXPLORE = [
  { href: "/guide", overline: "처음이라면", title: "게임 가이드", text: "고3부터 은퇴까지, 한 시즌이 흘러가는 순서" },
  {
    href: "/guide#leagues",
    overline: "리그",
    title: "리그와 구단",
    text: `${LEAGUE_CODES.map((league) => LEAGUE_LABELS[league].replace(" 리그", "")).join("·")} 리그의 구단 ${ALL_PRO_TEAMS.length}개`,
  },
  { href: "/guide#awards", overline: "기록", title: "수상과 타이틀", text: "리그 MVP부터 홈런왕·베스트 나인까지" },
  { href: "/settings", overline: "설정", title: "세이브와 계정", text: "세이브 내보내기·가져오기, 화면 테마" },
];

export function ExploreGrid() {
  return (
    <nav className={home.grid} aria-label="둘러보기">
      {EXPLORE.map((item) => (
        <Link key={item.href} href={item.href} className={home.explore}>
          <span className={home.overline}>{item.overline}</span>
          <strong>{item.title}</strong>
          <p>
            {item.text} <span aria-hidden="true">→</span>
          </p>
        </Link>
      ))}
    </nav>
  );
}

// ── 업데이트 소식 ──

const latestDate = NEWS[0]?.date;

export function NewsPanel({ count = 4 }: { count?: number }) {
  return (
    <section className={home.panel} aria-labelledby="home-news-title">
      <div className={home.panelHead}>
        <div>
          <span className={home.overline}>업데이트</span>
          <h2 id="home-news-title" className={home.panelTitle}>
            소식
          </h2>
        </div>
        <Link href="/guide#news" className={home.more}>
          전체 보기 →
        </Link>
      </div>
      <NewsList items={NEWS.slice(0, count)} />
    </section>
  );
}

export function NewsList({ items, withSummary = false }: { items: typeof NEWS; withSummary?: boolean }) {
  return (
    <ul className={home.news}>
      {items.map((item) => (
        <li key={`${item.date}-${item.title}`}>
          <div className={home.newsHead}>
            <span className={home.chip}>{NEWS_KIND_LABELS[item.kind]}</span>
            {item.date === latestDate && <span className={home.chipNew}>새 소식</span>}
            <strong>{item.title}</strong>
          </div>
          {withSummary && <p className={home.newsSummary}>{item.summary}</p>}
          <p className={home.newsDate}>{item.date.replaceAll("-", ".")}</p>
        </li>
      ))}
    </ul>
  );
}
