"use client";

// 랭킹: 은퇴한 선수를 메이저리그 MVP · 최고 OVR · 은퇴 가치 세 부문으로 줄 세운다 (FE.md 💬G25).
// - 전체: 서버가 모든 계정의 은퇴 기록으로 30분마다 만드는 순위 (💬E30). 서버에 아직 없으면 준비 중으로 보여 준다
// - 내 선수: 이 브라우저의 은퇴 커리어와 로그인한 계정의 은퇴 선수를 같은 계산(lib/rankings.ts)으로 줄 세운다

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { BUST_CROP, PlayerAvatar } from "@/components/PlayerAvatar";
import { CareerCardDialog } from "@/components/CareerCardDialog";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { POSITION_LABELS } from "@/content/labels";
import { findTeam } from "@/content/teams";
import home from "@/features/home/home.module.css";
import { useRetiredPlayers } from "@/features/team/useRetiredPlayers";
import { specOfPlayer, type AvatarSpec } from "@/lib/character/avatar";
import {
  RANKING_CATEGORIES,
  RANKING_INFO,
  formatScore,
  rankEntries,
  rankingScores,
  type RankingCategory,
  type RankingEntry,
} from "@/lib/rankings";
import type { GameState } from "@/engine";
import { publicCareerSave, rankingBoard, serverClient, serverErrorMessage, withSession, type ServerClient, type ServerRankingBoard, type ServerResult } from "@/storage/remote";
import { useGame } from "@/store/GameProvider";
import { expireSession, saveSession, useSession } from "@/store/session";
import css from "./rankings.module.css";

type Scope = "all" | "mine";
const SCOPES: { code: Scope; label: string }[] = [
  { code: "all", label: "전체" },
  { code: "mine", label: "내 선수" },
];

export function RankingsScreen() {
  const [category, setCategory] = useState<RankingCategory>("mlb_mvp");
  const [scope, setScope] = useState<Scope>("all");
  const [client] = useState<ServerClient | null>(() => serverClient());
  const tabRefs = useRef<Partial<Record<RankingCategory, HTMLButtonElement | null>>>({});

  // 부문 탭은 좌우 화살표로 옮긴다 (WAI-ARIA 탭 패턴)
  function moveTab(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = RANKING_CATEGORIES.indexOf(category);
    const step = event.key === "ArrowRight" ? 1 : RANKING_CATEGORIES.length - 1;
    const next = RANKING_CATEGORIES[(index + step) % RANKING_CATEGORIES.length];
    setCategory(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className={css.screen}>
      <header className={css.intro}>
        <span className={home.overline}>은퇴 선수 기록</span>
        <h1 className={css.title}>랭킹</h1>
        <p className={css.lead}>은퇴한 선수들의 커리어를 세 부문으로 줄 세워요.</p>
      </header>

      <div className={css.controls}>
        <div className={css.tabs} role="tablist" aria-label="랭킹 부문" onKeyDown={moveTab}>
          {RANKING_CATEGORIES.map((code) => (
            <button
              key={code}
              ref={(node) => {
                tabRefs.current[code] = node;
              }}
              type="button"
              role="tab"
              id={`ranking-tab-${code}`}
              aria-controls="ranking-panel"
              aria-selected={category === code}
              tabIndex={category === code ? 0 : -1}
              className={css.tab}
              onClick={() => setCategory(code)}
            >
              {RANKING_INFO[code].label}
            </button>
          ))}
        </div>
        <div className={css.scopes} role="group" aria-label="누구의 순위를 볼지">
          {SCOPES.map((item) => (
            <button key={item.code} type="button" className={css.scope} aria-pressed={scope === item.code} onClick={() => setScope(item.code)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <section id="ranking-panel" role="tabpanel" aria-labelledby={`ranking-tab-${category}`} className={home.panel}>
        <div className={home.panelHead}>
          <div>
            <span className={home.overline}>{scope === "all" ? "모든 계정의 은퇴 선수" : "이 브라우저와 내 계정의 은퇴 선수"}</span>
            <h2 className={home.panelTitle}>{RANKING_INFO[category].label}</h2>
          </div>
        </div>
        <p className={css.text}>{RANKING_INFO[category].description}</p>
        {scope === "all" && <p className={css.updated}>점수가 같으면 먼저 시작한 커리어가 위예요.</p>}
        {scope === "all" ? <AllBoard client={client} category={category} /> : <MyBoard client={client} category={category} />}
      </section>
    </div>
  );
}

// ── 전체 (서버) ──

type BoardLoad = { status: "loading" } | { status: "done"; result: ServerResult<ServerRankingBoard> };
type ServerViewState =
  | { status: "idle" }
  | { status: "loading"; careerId: number }
  | { status: "viewing"; game: GameState }
  | { status: "error" };

function AllBoard({ client, category }: { client: ServerClient | null; category: RankingCategory }) {
  if (!client) return <p className={css.text}>서버 주소가 없는 빌드라서 전체 랭킹을 볼 수 없어요. 내 선수 순위는 볼 수 있어요.</p>;
  return <ServerBoard key={category} client={client} category={category} />;
}

function ServerBoard({ client, category }: { client: ServerClient; category: RankingCategory }) {
  const [load, setLoad] = useState<BoardLoad>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<ServerViewState>({ status: "idle" });

  useEffect(() => {
    let alive = true;
    rankingBoard(client, category).then((result) => {
      if (alive) setLoad({ status: "done", result });
    });
    return () => {
      alive = false;
    };
  }, [client, category, attempt]);

  async function openCard(careerId: number) {
    setView({ status: "loading", careerId });
    const result = await publicCareerSave(client, careerId);
    if (!result.ok) {
      setView({ status: "error" });
      return;
    }
    setView({ status: "viewing", game: result.value.state });
  }

  if (load.status === "loading") return <p className={css.text}>순위를 불러오는 중이에요…</p>;
  const { result } = load;
  if (!result.ok) {
    if (result.error.kind === "http" && result.error.status === 404) {
      return (
        <div className={css.waiting}>
          <strong>전체 랭킹은 아직 열리지 않았어요</strong>
          <p>
            서버가 모든 계정의 은퇴 기록을 모아 30분마다 순위를 만들면 여기에 나와요. 그동안 &lsquo;내 선수&rsquo;에서 내 은퇴 선수들의 순위를 같은 기준으로 볼
            수 있어요.
          </p>
        </div>
      );
    }
    return (
      <div className={css.waiting}>
        <p className={styles.bad}>{serverErrorMessage(result.error)}</p>
        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => {
              setLoad({ status: "loading" });
              setAttempt((value) => value + 1);
            }}
          >
            다시 불러오기
          </button>
        </div>
      </div>
    );
  }

  const { entries, updated_at } = result.value;
  const updated = new Date(updated_at);
  const isLoading = view.status === "loading";
  return (
    <>
      {view.status === "error" && <p className={css.updated}>커리어 기록을 불러오지 못했어요. 다시 눌러 보세요.</p>}
      {entries.length === 0 ? (
        <p className={css.text}>아직 이 부문에 오른 선수가 없어요.</p>
      ) : (
        <ol className={css.board}>
          {entries.map((row) => (
            <li
              key={row.career_id}
              className={`${css.row} ${row.rank <= 3 ? css.top : ""}${isLoading ? ` ${css.loading}` : ""}`}
              tabIndex={0}
              role="button"
              aria-busy={view.status === "loading" && view.careerId === row.career_id}
              onClick={() => { if (!isLoading) openCard(row.career_id); }}
              onKeyDown={(e) => { if (!isLoading && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openCard(row.career_id); } }}
            >
              <span className={css.rank}>{row.rank}</span>
              {row.avatar_spec
                ? <PlayerAvatar spec={row.avatar_spec as AvatarSpec} crop={BUST_CROP} className={css.bust} />
                : <span className={css.bustEmpty} aria-hidden="true" />
              }
              <span className={css.who}>
                <strong>{row.player_name}</strong>
                <span className={css.meta}>
                  {positionLabel(row.position, row.role)}
                  {row.last_team_code && findTeam(row.last_team_code) && ` · ${findTeam(row.last_team_code)?.name}`}
                </span>
              </span>
              <span className={css.value} title={formatScore(category, row.value)}>
                {formatScore(category, row.value, true)}
              </span>
            </li>
          ))}
        </ol>
      )}
      {!Number.isNaN(updated.getTime()) && (
        <p className={css.updated}>
          {updated.toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })} 기준
        </p>
      )}
      {view.status === "viewing" && <CareerCardDialog game={view.game} onClose={() => setView({ status: "idle" })} />}
    </>
  );
}

function positionLabel(position: string, role: string): string {
  if (position in POSITION_LABELS) return POSITION_LABELS[position as keyof typeof POSITION_LABELS];
  return role === "pitcher" ? "투수" : "타자";
}


// ── 내 선수 ──

type MyEntry = RankingEntry & { state: GameState; where: "browser" | "account" };

function entryOf(state: GameState, id: string, where: MyEntry["where"]): MyEntry {
  return { id, name: state.player.name, scores: rankingScores(state), state, where };
}

function MyBoard({ client, category }: { client: ServerClient | null; category: RankingCategory }) {
  const { store } = useGame();
  const session = useSession();
  const local = store.game?.careerStatus === "retired" && store.game.history.length > 0 ? store.game : null;
  // TeamScreen과 동일하게 withSession으로 감싸야 access token 만료 시 자동 갱신된다
  // session?.userId를 dep으로 써서 token rotation 후 새 클라이언트 생성을 막는다
  const target = useMemo(
    () => (client && session ? withSession(client, session, saveSession, expireSession) : client),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, session?.userId],
  );

  if (target && session) {
    return <AccountBoard key={session.userId} client={target} local={local} category={category} />;
  }
  return (
    <MyList
      entries={local ? [entryOf(local, `browser-${local.seed}`, "browser")] : []}
      category={category}
      note="로그인하면 계정에 남긴 은퇴 선수들도 함께 줄 세워요."
    />
  );
}

function AccountBoard({ client, local, category }: { client: ServerClient; local: GameState | null; category: RankingCategory }) {
  const { load, reload } = useRetiredPlayers(client);
  const localEntry = local ? [entryOf(local, `browser-${local.seed}`, "browser")] : [];

  if (load.status === "loading") return <p className={css.text}>계정의 은퇴 선수를 불러오는 중이에요…</p>;
  if (load.status === "error") {
    return (
      <>
        {localEntry.length > 0 && <MyList entries={localEntry} category={category} />}
        <div className={css.waiting}>
          <p className={styles.bad}>계정의 은퇴 선수를 불러오지 못했어요. {load.message}</p>
          <div className={styles.actions}>
            <button type="button" onClick={reload}>
              다시 불러오기
            </button>
          </div>
        </div>
      </>
    );
  }
  // 이 브라우저의 커리어를 이미 계정에 올렸으면 한 번만 센다 (같은 시드)
  const fromAccount = load.players.flatMap((player) => (player.state ? [entryOf(player.state, `account-${player.careerId}`, "account")] : []));
  const seeds = new Set(fromAccount.map((entry) => entry.state.seed));
  const entries = [...fromAccount, ...localEntry.filter((entry) => !seeds.has(entry.state.seed))];
  const missing = load.players.filter((player) => !player.state).length;
  return (
    <MyList
      entries={entries}
      category={category}
      note={missing > 0 ? `${missing}명은 서버에서 커리어 기록을 받지 못해서 순위에서 빠졌어요.` : undefined}
    />
  );
}

function MyList({ entries, category, note }: { entries: MyEntry[]; category: RankingCategory; note?: string }) {
  const ranked = rankEntries(entries, category);
  const others = RANKING_CATEGORIES.filter((code) => code !== category);
  const [viewing, setViewing] = useState<GameState | null>(null);
  return (
    <>
      {ranked.length === 0 ? (
        <div className={css.waiting}>
          <strong>{entries.length === 0 ? "아직 은퇴한 선수가 없어요" : "아직 메이저리그 MVP를 받은 선수가 없어요"}</strong>
          <p>
            {entries.length === 0
              ? "커리어를 은퇴까지 마치면 여기에 올라요."
              : "미국 리그 1군에서 시즌 MVP를 받으면 이 부문에 올라요."}
          </p>
          {entries.length === 0 && (
            <Link href="/play" className={css.link}>
              경기 화면으로
            </Link>
          )}
        </div>
      ) : (
        <ol className={css.board}>
          {ranked.map(({ rank, entry }) => {
            const last = entry.state.history[entry.state.history.length - 1];
            return (
              <li
                key={entry.id}
                className={`${css.row} ${rank <= 3 ? css.top : ""}`}
                tabIndex={0}
                role="button"
                onClick={() => setViewing(entry.state)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setViewing(entry.state); } }}
              >
                <span className={css.rank}>{rank}</span>
                <PlayerAvatar spec={specOfPlayer(entry.state.player)} crop={BUST_CROP} className={css.bust} />
                <span className={css.who}>
                  <strong>{entry.name}</strong>
                  <span className={css.meta}>
                    {POSITION_LABELS[entry.state.player.position]}
                    {last && <TeamName code={last.teamCode} />}
                  </span>
                  <span className={css.others}>
                    {others.map((code) => `${RANKING_INFO[code].short} ${formatScore(code, entry.scores[code], true)}`).join(" · ")}
                    {entry.where === "browser" && " · 이 브라우저"}
                  </span>
                </span>
                <span className={css.value} title={formatScore(category, entry.scores[category])}>
                  {formatScore(category, entry.scores[category], true)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {note && <p className={css.updated}>{note}</p>}
      {viewing && <CareerCardDialog game={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
