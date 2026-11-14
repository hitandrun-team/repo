"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { BUST_CROP, PlayerAvatar } from "@/components/PlayerAvatar";
import styles from "@/components/game.module.css";
import { ARCHETYPE_LABELS, POSITION_LABELS } from "@/content/labels";
import { beginGoogleLogin, loginAvailable } from "@/features/account/login";
import { CareerCard } from "@/features/career/CareerCard";
import home from "@/features/home/home.module.css";
import modal from "@/features/play/modal.module.css";
import { specOfPlayer } from "@/lib/character/avatar";
import { CARD_TIER_LABELS } from "@/lib/careerCard";
import {
  ALL_SLOTS,
  SLOT_LABELS,
  TEAM_COLORS,
  TEAM_COLOR_LABELS,
  EMPTY_TEAM,
  TEAM_NAME_MAX,
  assign,
  cleanTeamName,
  leagueLevelText,
  pruneTeam,
  slotOf,
  teamRating,
  type MyTeam,
  type RetiredPlayer,
  type SlotCode,
} from "@/lib/myTeam";
import { prepareTeamEmblem } from "@/lib/teamEmblem";
import { parseMyTeam, readTeamEmblem, writeTeamEmblem } from "@/storage/myTeam";
import { fetchMyTeam, saveMyTeam, serverClient, withSession, type ServerClient } from "@/storage/remote";
import { saveSession, useSession } from "@/store/session";
import { TeamField } from "./TeamField";
import { useRetiredPlayers } from "./useRetiredPlayers";
import css from "./team.module.css";

// 구단 탭은 이름·색·팀 OVR과 선수 명단, 팀 관리 탭은 야구장 그림 위의 자리 배치
type Tab = "club" | "manage";
const TABS: { code: Tab; label: string }[] = [
  { code: "club", label: "구단" },
  { code: "manage", label: "팀 관리" },
];

// 내 구단: 서버에 남은 내 은퇴 선수들로 명단을 꾸린다 (FE.md 💬G22). 로그인한 사람만 쓸 수 있다
export function TeamScreen() {
  const [client] = useState<ServerClient | null>(() => serverClient());
  const session = useSession();
  // 로그인했으면 그 계정으로, 아니면 개발용 사용자 번호로 부른다 (설정 화면의 서버 저장과 같다).
  // useMemo로 session이 바뀔 때만 새 클라이언트를 만든다 — 렌더링마다 새 객체가 생기면
  // useRetiredPlayers의 effect가 불필요하게 재실행되고, 동시 refresh 경쟁 조건이 발생한다.
  const target = useMemo(
    () => (client && session ? withSession(client, session, saveSession) : client),
    // token rotation으로 session.accessToken이 바뀌어도 새 client를 만들지 않는다:
    // refreshableClient.accessToken이 이미 뮤테이션되어 있고, 새 client가 생기면
    // useRetiredPlayers effect가 불필요하게 재실행되어 중복 요청이 발생한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, session?.userId],
  );

  return (
    <div className={css.screen}>
      <header className={css.intro}>
        <span className={home.overline}>은퇴 선수 드림팀</span>
        <h1 className={css.title}>내 구단</h1>
        <p className={css.lead}>은퇴한 내 선수들을 모아 구단을 만들고, 팀 관리에서 야구장 자리마다 선수를 세워요.</p>
      </header>
      {!target ? (
        <section className={home.panel}>
          <p>서버 주소가 없는 빌드라서 내 구단을 쓸 수 없어요.</p>
        </section>
      ) : target.userId === null ? (
        <LoginGate />
      ) : (
        <TeamLoader key={target.userId} client={target} userId={target.userId} />
      )}
    </div>
  );
}

function LoginGate() {
  const [error, setError] = useState<string | null>(null);
  return (
    <section className={home.panel}>
      <h2 className={home.panelTitle}>로그인하면 내 구단을 꾸릴 수 있어요</h2>
      <p className={css.muted}>은퇴한 선수 기록은 계정(서버)에 남아 있어야 구단에 넣을 수 있어요. 은퇴한 커리어를 로그인한 계정에 올리면 여기에 나와요.</p>
      {error && <p className={styles.bad}>{error}</p>}
      {loginAvailable() ? (
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={() => setError(beginGoogleLogin("/team"))}>
            구글로 로그인
          </button>
        </div>
      ) : (
        <p className={css.muted}>이 빌드에는 로그인 설정이 없어요.</p>
      )}
    </section>
  );
}

function TeamLoader({ client, userId }: { client: ServerClient; userId: number }) {
  const { load, reload } = useRetiredPlayers(client);

  if (load.status === "loading") {
    return (
      <section className={home.panel} aria-live="polite">
        <p className={css.muted}>서버에서 은퇴 선수를 불러오는 중이에요…</p>
      </section>
    );
  }
  if (load.status === "error") {
    return (
      <section className={home.panel}>
        <p className={styles.bad}>{load.message}</p>
        <div className={styles.actions}>
          <button type="button" onClick={reload}>
            다시 불러오기
          </button>
        </div>
      </section>
    );
  }
  if (load.players.length === 0) {
    return (
      <section className={home.panel}>
        <h2 className={home.panelTitle}>아직 은퇴한 선수가 없어요</h2>
        <p className={css.muted}>커리어를 은퇴까지 마치고 로그인한 계정에 올리면, 그 선수가 여기 명단에 들어와요.</p>
        <div className={styles.actions}>
          <Link href="/play" className={css.linkButton}>
            경기 화면으로
          </Link>
        </div>
      </section>
    );
  }
  return <TeamBuilder players={load.players} userId={userId} missingSaves={load.missingSaves} client={client} />;
}

function TeamBuilder({ players, userId, missingSaves, client }: { players: RetiredPlayer[]; userId: number; missingSaves: number; client: ServerClient }) {
  const [team, setTeam] = useState<MyTeam>(EMPTY_TEAM);
  const [teamLoading, setTeamLoading] = useState(true);
  const [teamLoadFailed, setTeamLoadFailed] = useState(false);
  const [teamAttempt, setTeamAttempt] = useState(0);
  const [nameDraft, setNameDraft] = useState(EMPTY_TEAM.name);
  const [saveFailed, setSaveFailed] = useState(false);
  const [emblemBusy, setEmblemBusy] = useState(false);
  const [emblemError, setEmblemError] = useState<string | null>(null);
  const emblemFile = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState<RetiredPlayer | null>(null);
  const [tab, setTab] = useState<Tab>("club");
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  useEffect(() => {
    let alive = true;
    fetchMyTeam(client).then((result) => {
      if (!alive) return;
      setTeamLoadFailed(!result.ok);
      const loaded = result.ok ? pruneTeam(parseMyTeam(JSON.stringify(result.value)), players) : EMPTY_TEAM;
      let emblem: string | undefined;
      try { emblem = readTeamEmblem(window.localStorage, userId); } catch { /* 저장소가 막혀도 서버 구단은 보여 준다. */ }
      setTeam({ ...loaded, ...(emblem ? { emblem } : {}) });
      setNameDraft(loaded.name);
      setTeamLoading(false);
    });
    return () => { alive = false; };
  // players와 client는 TeamBuilder 마운트 시 고정이므로 deps 배열에 넣지 않는다
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamAttempt]);

  async function update(next: MyTeam) {
    setTeam(next);
    setSaveFailed(false);
    const result = await saveMyTeam(client, next);
    if (!result.ok) setSaveFailed(true);
  }

  async function uploadEmblem(file: File) {
    setEmblemBusy(true); setEmblemError(null);
    try {
      const emblem = await prepareTeamEmblem(file);
      if (!writeTeamEmblem(window.localStorage, userId, emblem)) throw new Error("사진을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.");
      setTeam((previous) => ({ ...previous, emblem }));
    } catch (error) { setEmblemError(error instanceof Error ? error.message : "사진을 저장하지 못했어요."); }
    finally { setEmblemBusy(false); }
  }

  function removeEmblem() {
    try {
      if (!writeTeamEmblem(window.localStorage, userId)) throw new Error();
      setTeam({ ...team, emblem: undefined }); setEmblemError(null);
    } catch { setEmblemError("사진을 지우지 못했어요. 브라우저 저장 공간을 확인해 주세요."); }
  }

  function commitName() {
    const name = cleanTeamName(nameDraft);
    setNameDraft(name);
    if (name !== team.name) update({ ...team, name });
  }

  // 탭 목록 안에서는 좌우 화살표로 옮긴다 (WAI-ARIA 탭 패턴)
  function moveTab(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = TABS.findIndex((item) => item.code === tab);
    const next = TABS[(index + (event.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length].code;
    setTab(next);
    tabRefs.current[next]?.focus();
  }

  if (teamLoading) {
    return (
      <section className={home.panel} aria-live="polite">
        <p className={css.muted}>구단 정보를 불러오는 중이에요…</p>
      </section>
    );
  }

  const overall = teamRating(team, players);

  return (
    <>
      {teamLoadFailed && <div className={css.callout}><p>구단 이름과 자리 배치를 서버에서 불러오지 못해 임시 기본값을 보여 드려요. 아래 은퇴 선수 기록은 별도로 조회해요.</p><button type="button" onClick={() => { setTeamLoading(true); setTeamAttempt((value) => value + 1); }}>구단 설정 다시 불러오기</button></div>}
      <div className={css.tabs} role="tablist" aria-label="내 구단 화면" onKeyDown={moveTab}>
        {TABS.map((item) => (
          <button
            key={item.code}
            ref={(node) => {
              tabRefs.current[item.code] = node;
            }}
            type="button"
            role="tab"
            id={`team-tab-${item.code}`}
            aria-controls={`team-panel-${item.code}`}
            aria-selected={tab === item.code}
            tabIndex={tab === item.code ? 0 : -1}
            className={css.tab}
            onClick={() => setTab(item.code)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`team-panel-${tab}`} aria-labelledby={`team-tab-${tab}`} className={css.tabPanel}>
        {tab === "club" ? (
          <>
            <section className={`${home.panel} ${css.identity}`} aria-label="구단 정보">
              <div className={`${css.badge} ${css[team.color]}`} aria-hidden="true">
                {team.emblem ? <Image src={team.emblem} alt="" width={128} height={128} unoptimized className={css.customEmblem} /> : (nameDraft.trim() || team.name).slice(0, 1)}
              </div>
              <div className={css.identityForm}>
                <label className={styles.field}>
                  <span>구단 이름</span>
                  <input
                    value={nameDraft}
                    maxLength={TEAM_NAME_MAX}
                    onChange={(event) => setNameDraft(event.target.value)}
                    onBlur={commitName}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                  />
                </label>
                <div className={styles.actions}>
                  <input ref={emblemFile} type="file" accept="image/png,image/jpeg,image/webp" aria-label="구단 엠블럼 사진" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void uploadEmblem(file); }} />
                  <button type="button" disabled={emblemBusy} onClick={() => emblemFile.current?.click()}>{emblemBusy ? "사진 처리 중" : "엠블럼 사진 올리기"}</button>
                  {team.emblem && <button type="button" disabled={emblemBusy} onClick={removeEmblem}>기본 엠블럼으로</button>}
                </div>
                <p className={css.note}>PNG·JPG·WebP, 5MB 이하. 사진은 가운데를 정사각형으로 잘라 이 브라우저에만 저장해요.</p>
                {emblemError && <p className={styles.bad} role="alert">{emblemError}</p>}
                <div className={css.colors} role="group" aria-label="구단 색">
                  {TEAM_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`${css.swatch} ${css[color]}`}
                      aria-pressed={team.color === color}
                      aria-label={TEAM_COLOR_LABELS[color]}
                      title={TEAM_COLOR_LABELS[color]}
                      onClick={() => update({ ...team, color })}
                    />
                  ))}
                </div>
              </div>
              <div className={css.rating}>
                <span className={home.overline}>팀 OVR</span>
                <strong>{overall.ovr ?? "–"}</strong>
                <span>{overall.ovr === null ? "선수를 넣으면 계산돼요" : leagueLevelText(overall.ovr)}</span>
                <span>
                  {overall.filled}/{ALL_SLOTS.length}명
                </span>
              </div>
            </section>
            {overall.filled === 0 && (
              <div className={css.callout}>
                <p>아직 자리에 선 선수가 없어요. 팀 관리에서 야구장 자리를 눌러 선수를 세워 보세요.</p>
                <button type="button" className={styles.primary} onClick={() => setTab("manage")}>
                  팀 관리로
                </button>
              </div>
            )}

            <section className={home.panel} aria-labelledby="team-roster-title">
              <div className={home.panelHead}>
                <div>
                  <span className={home.overline}>은퇴 선수</span>
                  <h2 id="team-roster-title" className={home.panelTitle}>
                    선수 명단
                  </h2>
                </div>
                <span className={css.muted}>{players.length}명</span>
              </div>
              {missingSaves > 0 && (
                <p className={css.note}>{missingSaves}명은 서버에서 커리어 기록을 받지 못해서 그림과 OVR 없이 보여요. 팀 OVR에서도 빠져요.</p>
              )}
              <ul className={css.roster}>
                {players.map((player) => (
                  <RosterCard key={player.careerId} player={player} slot={slotOf(team, player.careerId)} onOpen={() => setViewing(player)} />
                ))}
              </ul>
            </section>
          </>
        ) : (
          <TeamField team={team} players={players} onAssign={(slot: SlotCode, careerId: number | null) => update(assign(team, slot, careerId))} />
        )}
      </div>
      {saveFailed && <p className={styles.bad}>구단 구성을 서버에 저장하지 못했어요. 잠시 뒤에 다시 변경해 보세요.</p>}
      <p className={css.note}>구단 이름과 자리 배치는 로그인한 계정에 저장돼요. 다른 기기에서도 그대로 볼 수 있어요.</p>

      {viewing?.state && <CardDialog player={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

function positionText(player: RetiredPlayer): string {
  return player.position ? POSITION_LABELS[player.position] : player.playerType === "batter" ? "타자" : "투수";
}

function RosterCard({ player, slot, onOpen }: { player: RetiredPlayer; slot: SlotCode | null; onOpen: () => void }) {
  const { card, state } = player;
  const body = (
    <>
      {state ? (
        <PlayerAvatar spec={specOfPlayer(state.player)} crop={BUST_CROP} className={css.bust} />
      ) : (
        <span className={css.bustEmpty} aria-hidden="true" />
      )}
      <span className={css.rosterText}>
        <strong>{player.name}</strong>
        <span>
          {positionText(player)}
          {state && ` · ${ARCHETYPE_LABELS[state.player.archetype]}`}
          {card && ` · ${card.firstYear}–${card.lastYear}`}
        </span>
        {card?.headline && <span className={css.headline}>{card.headline}</span>}
      </span>
      <span className={css.rosterSide}>
        <span className={css.rosterOvr}>{card ? card.bestOvr : "–"}</span>
        <span className={slot ? css.inSlot : css.bench}>{slot ? SLOT_LABELS[slot] : "벤치"}</span>
      </span>
    </>
  );
  const tierClass = card ? css[`tier_${card.tier}`] : "";
  return (
    <li className={`${css.rosterItem} ${tierClass}`}>
      {state ? (
        <button
          type="button"
          className={css.rosterCard}
          onClick={onOpen}
          aria-label={`${player.name} 커리어 카드 보기${card ? ` (${CARD_TIER_LABELS[card.tier]})` : ""}`}
        >
          {body}
        </button>
      ) : (
        <div className={css.rosterCard}>{body}</div>
      )}
    </li>
  );
}

function CardDialog({ player, onClose }: { player: RetiredPlayer; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  if (!player.state) return null;
  return (
    <dialog ref={dialog} className={`${modal.dialog} ${css.cardDialog}`} onClose={onClose} aria-label={`${player.name} 커리어 카드`}>
      <CareerCard game={player.state} />
      <button type="button" className={`${styles.primary} ${modal.confirm}`} onClick={() => dialog.current?.close()}>
        닫기
      </button>
    </dialog>
  );
}
