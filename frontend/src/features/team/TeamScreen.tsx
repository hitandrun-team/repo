"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
  BULLPEN_SLOTS,
  LINEUP_SLOTS,
  ROTATION_SLOTS,
  SLOT_LABELS,
  TEAM_COLORS,
  TEAM_COLOR_LABELS,
  TEAM_NAME_MAX,
  assign,
  canFill,
  cleanTeamName,
  leagueLevelText,
  outOfPosition,
  pruneTeam,
  slotGroup,
  slotOf,
  teamRating,
  type MyTeam,
  type RetiredPlayer,
  type SlotCode,
  type TeamRating,
} from "@/lib/myTeam";
import { loadMyTeam, writeMyTeam } from "@/storage/myTeam";
import { asUser, serverClient, type ServerClient } from "@/storage/remote";
import { useSession } from "@/store/session";
import { useRetiredPlayers } from "./useRetiredPlayers";
import css from "./team.module.css";

const PITCHING_SLOTS = [...ROTATION_SLOTS, ...BULLPEN_SLOTS];

// 내 구단: 서버에 남은 내 은퇴 선수들로 명단을 꾸린다 (FE.md 💬G22). 로그인한 사람만 쓸 수 있다
export function TeamScreen() {
  const [client] = useState<ServerClient | null>(() => serverClient());
  const session = useSession();
  // 로그인했으면 그 계정으로, 아니면 개발용 사용자 번호로 부른다 (설정 화면의 서버 저장과 같다)
  const target = client && session ? asUser(client, session) : client;

  return (
    <div className={css.screen}>
      <header className={css.intro}>
        <span className={home.overline}>은퇴 선수 드림팀</span>
        <h1 className={css.title}>내 구단</h1>
        <p className={css.lead}>은퇴한 내 선수들을 모아 라인업과 투수진을 꾸려요. 원래 포지션이 아닌 자리에도 넣을 수 있어요.</p>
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
  return <TeamBuilder players={load.players} userId={userId} missingSaves={load.missingSaves} />;
}

function TeamBuilder({ players, userId, missingSaves }: { players: RetiredPlayer[]; userId: number; missingSaves: number }) {
  // 이 화면은 서버 응답을 받은 뒤(브라우저에서만) 그려지므로 저장소를 바로 읽어도 된다
  const [team, setTeam] = useState<MyTeam>(() => pruneTeam(loadMyTeam(window.localStorage, userId), players));
  const [nameDraft, setNameDraft] = useState(team.name);
  const [saveFailed, setSaveFailed] = useState(false);
  const [viewing, setViewing] = useState<RetiredPlayer | null>(null);

  function update(next: MyTeam) {
    setTeam(next);
    setSaveFailed(!writeMyTeam(window.localStorage, userId, next));
  }

  function commitName() {
    const name = cleanTeamName(nameDraft);
    setNameDraft(name);
    if (name !== team.name) update({ ...team, name });
  }

  const overall = teamRating(team, players);
  const lineup = teamRating(team, players, LINEUP_SLOTS);
  const pitching = teamRating(team, players, PITCHING_SLOTS);
  const assignTo = (slot: SlotCode, careerId: number | null) => update(assign(team, slot, careerId));

  return (
    <>
      <section className={`${home.panel} ${css.identity}`} aria-label="구단 정보">
        <div className={`${css.badge} ${css[team.color]}`} aria-hidden="true">
          {(nameDraft.trim() || team.name).slice(0, 1)}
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
            {overall.filled}/{LINEUP_SLOTS.length + PITCHING_SLOTS.length}명
          </span>
        </div>
      </section>
      {saveFailed && <p className={styles.bad}>구단 구성을 이 브라우저에 저장하지 못했어요. 저장 공간을 확인해 주세요.</p>}

      <SlotSection
        overline="타선"
        title="선발 라인업"
        slots={LINEUP_SLOTS}
        rating={lineup}
        team={team}
        players={players}
        onAssign={assignTo}
      />
      <SlotSection
        overline="마운드"
        title="투수진"
        slots={PITCHING_SLOTS}
        rating={pitching}
        team={team}
        players={players}
        onAssign={assignTo}
      />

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
      <p className={css.note}>구단 이름과 자리 배치는 이 브라우저에 저장돼요. 다른 기기에서는 처음부터 꾸려야 해요.</p>

      {viewing?.state && <CardDialog player={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

function positionText(player: RetiredPlayer): string {
  return player.position ? POSITION_LABELS[player.position] : player.playerType === "batter" ? "타자" : "투수";
}

function ovrText(player: RetiredPlayer): string {
  return player.card ? `OVR ${player.card.bestOvr}` : "OVR 모름";
}

type SlotSectionProps = {
  overline: string;
  title: string;
  slots: readonly SlotCode[];
  rating: TeamRating;
  team: MyTeam;
  players: RetiredPlayer[];
  onAssign: (slot: SlotCode, careerId: number | null) => void;
};

function SlotSection({ overline, title, slots, rating, team, players, onAssign }: SlotSectionProps) {
  const byId = new Map(players.map((player) => [player.careerId, player]));
  const eligible = players.filter((player) => canFill(player, slots[0]));
  return (
    <section className={home.panel} aria-label={title}>
      <div className={home.panelHead}>
        <div>
          <span className={home.overline}>{overline}</span>
          <h2 className={home.panelTitle}>{title}</h2>
        </div>
        <span className={css.muted}>
          {rating.ovr === null ? `${rating.filled}/${slots.length}명` : `OVR ${rating.ovr} · ${rating.filled}/${slots.length}명`}
        </span>
      </div>
      {eligible.length === 0 && (
        <p className={css.note}>{slots[0] === "C" ? "은퇴한 타자" : "은퇴한 투수"}가 아직 없어서 이 자리는 채울 수 없어요.</p>
      )}
      <ul className={css.slots}>
        {slots.map((slot) => (
          <SlotCard
            key={slot}
            slot={slot}
            player={byId.get(team.slots[slot] ?? -1) ?? null}
            eligible={eligible}
            team={team}
            onChange={(careerId) => onAssign(slot, careerId)}
          />
        ))}
      </ul>
    </section>
  );
}

type SlotCardProps = {
  slot: SlotCode;
  player: RetiredPlayer | null;
  eligible: RetiredPlayer[];
  team: MyTeam;
  onChange: (careerId: number | null) => void;
};

function SlotCard({ slot, player, eligible, team, onChange }: SlotCardProps) {
  const moved = player !== null && outOfPosition(player, slot);
  return (
    <li className={`${css.slot} ${player ? css.slotFilled : ""}`}>
      <div className={css.slotHead}>
        <span className={css.slotLabel}>{SLOT_LABELS[slot]}</span>
        {moved && <span className={css.moved}>{slotGroup(slot) === "lineup" ? "포지션 이동" : "보직 이동"}</span>}
      </div>
      <div className={css.slotBody}>
        {player?.state ? (
          <PlayerAvatar spec={specOfPlayer(player.state.player)} crop={BUST_CROP} className={css.bust} />
        ) : (
          <span className={css.bustEmpty} aria-hidden="true" />
        )}
        <div className={css.slotText}>
          <strong>{player ? player.name : "비어 있음"}</strong>
          {player && (
            <span>
              {positionText(player)} · {ovrText(player)}
            </span>
          )}
        </div>
      </div>
      <select
        className={css.pick}
        value={player?.careerId ?? ""}
        aria-label={`${SLOT_LABELS[slot]} 선수 고르기`}
        disabled={eligible.length === 0}
        onChange={(event) => onChange(event.target.value === "" ? null : Number(event.target.value))}
      >
        <option value="">{player ? "자리 비우기" : "선수 고르기"}</option>
        {eligible.map((candidate) => {
          const where = slotOf(team, candidate.careerId);
          const elsewhere = where !== null && where !== slot ? ` (지금 ${SLOT_LABELS[where]})` : "";
          return (
            <option key={candidate.careerId} value={candidate.careerId}>
              {candidate.name} · {positionText(candidate)} · {ovrText(candidate)}
              {elsewhere}
            </option>
          );
        })}
      </select>
    </li>
  );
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
