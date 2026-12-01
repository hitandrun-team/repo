"use client";

// 내 구단의 "팀 관리" 탭: 야구장 그림 위의 자리를 눌러 은퇴 선수를 넣는다.
// 경기장 안에는 수비 8자리와 마운드(1선발)가, 홈 옆에는 지명타자가 서고, 나머지 투수 8명은 아래 더그아웃에 앉는다

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BUST_CROP, PlayerAvatar } from "@/components/PlayerAvatar";
import styles from "@/components/game.module.css";
import { POSITION_LABELS } from "@/content/labels";
import home from "@/features/home/home.module.css";
import modal from "@/features/play/modal.module.css";
import { specOfPlayer } from "@/lib/character/avatar";
import {
  BULLPEN_SLOTS,
  LINEUP_SLOTS,
  ROTATION_SLOTS,
  SLOT_LABELS,
  candidatesFor,
  occupantAt,
  outOfPosition,
  slotGroup,
  slotOf,
  teamRating,
  type MyTeam,
  type RetiredPlayer,
  type SlotCode,
  type SlotOccupant,
} from "@/lib/myTeam";
import team from "./team.module.css";
import css from "./field.module.css";

// 그림 좌표 (viewBox 400×430). 홈 플레이트는 (200, 340), 베이스 사이는 110
const W = 400;
const H = 430;
const HOME = { x: 200, y: 340 };
const BASE = 110 / Math.SQRT2;
const FIRST = { x: HOME.x + BASE, y: HOME.y - BASE };
const SECOND = { x: HOME.x, y: HOME.y - 2 * BASE };
const THIRD = { x: HOME.x - BASE, y: HOME.y - BASE };
const MOUND = { x: HOME.x, y: HOME.y - BASE };

// 경기장 위 자리. 수비수는 베이스에서 조금 떨어진 실제 수비 위치쯤에 선다
export const FIELD_SPOTS: { slot: SlotCode; x: number; y: number }[] = [
  { slot: "CF", x: 200, y: 66 },
  { slot: "LF", x: 82, y: 122 },
  { slot: "RF", x: 318, y: 122 },
  { slot: "SS", x: 150, y: 176 },
  { slot: "2B", x: 250, y: 176 },
  { slot: "3B", x: 94, y: 252 },
  { slot: "1B", x: 306, y: 252 },
  { slot: "SP1", x: MOUND.x, y: MOUND.y },
  { slot: "C", x: HOME.x, y: 380 },
  { slot: "DH", x: 56, y: 380 },
];

// 마운드에 선 1선발을 뺀 나머지 투수 자리
const DUGOUT_ROTATION = ROTATION_SLOTS.filter((slot) => slot !== "SP1");
const PITCHING_SLOTS = [...ROTATION_SLOTS, ...BULLPEN_SLOTS];

type Props = {
  team: MyTeam;
  players: RetiredPlayer[];
  onAssign: (slot: SlotCode, careerId: number | null) => void;
};

export function TeamField({ team: myTeam, players, onAssign }: Props) {
  const [picking, setPicking] = useState<SlotCode | null>(null);
  const byId = new Map(players.map((player) => [player.careerId, player]));
  // 자리 고르기 팝업은 실제로 배치한 은퇴 선수만 안다 (샘플은 비울 수 없다)
  const playerAt = (slot: SlotCode) => byId.get(myTeam.slots[slot] ?? -1) ?? null;
  // 자리에 그릴 선수: 배치한 은퇴 선수가 없으면 기본 샘플
  const occupant = (slot: SlotCode) => occupantAt(byId, myTeam, slot);
  const lineup = teamRating(myTeam, players, LINEUP_SLOTS);
  const pitching = teamRating(myTeam, players, PITCHING_SLOTS);

  return (
    <>
      <section className={home.panel} aria-labelledby="field-title">
        <div className={home.panelHead}>
          <div>
            <span className={home.overline}>타선 9명 · 마운드</span>
            <h2 id="field-title" className={home.panelTitle}>
              수비 위치
            </h2>
          </div>
          <span className={css.summary}>
            타선 {lineup.ovr} · {lineup.filled}/{LINEUP_SLOTS.length}명
          </span>
        </div>
        <p className={css.hint}>자리를 눌러 선수를 넣거나 바꿔요. 원래 포지션이 아닌 자리에 서면 &lsquo;이동&rsquo; 표시가 붙어요.</p>
        <div className={`${css.field} ${team[myTeam.color]}`}>
          <FieldDrawing />
          {FIELD_SPOTS.map(({ slot, x, y }) => (
            <Spot
              key={slot}
              slot={slot}
              occupant={occupant(slot)}
              onPick={() => setPicking(slot)}
              style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
              placed
            />
          ))}
        </div>
      </section>

      <section className={home.panel} aria-labelledby="dugout-title">
        <div className={home.panelHead}>
          <div>
            <span className={home.overline}>더그아웃</span>
            <h2 id="dugout-title" className={home.panelTitle}>
              투수진
            </h2>
          </div>
          <span className={css.summary}>
            마운드 {pitching.ovr} · {pitching.filled}/{PITCHING_SLOTS.length}명
          </span>
        </div>
        <p className={css.hint}>1선발은 위 경기장의 마운드에 서요.</p>
        <div className={`${css.dugout} ${team[myTeam.color]}`}>
          <DugoutRow title="선발 로테이션" slots={DUGOUT_ROTATION} occupant={occupant} onPick={setPicking} />
          <DugoutRow title="불펜" slots={BULLPEN_SLOTS} occupant={occupant} onPick={setPicking} />
        </div>
      </section>

      {picking && (
        <SlotPicker
          key={picking}
          slot={picking}
          current={playerAt(picking)}
          team={myTeam}
          players={players}
          onAssign={onAssign}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  );
}

function DugoutRow({
  title,
  slots,
  occupant,
  onPick,
}: {
  title: string;
  slots: readonly SlotCode[];
  occupant: (slot: SlotCode) => SlotOccupant;
  onPick: (slot: SlotCode) => void;
}) {
  return (
    <div className={css.bench}>
      <h3 className={css.benchTitle}>{title}</h3>
      <ul className={css.benchSlots}>
        {slots.map((slot) => (
          <li key={slot}>
            <Spot slot={slot} occupant={occupant(slot)} onPick={() => onPick(slot)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// 자리 하나. 경기장 위에서는 그림 좌표에 얼굴 가운데가 오도록 놓는다.
// 은퇴 선수가 없으면 OVR 55짜리 기본 샘플을 그린다 — 눌러서 실제 선수를 넣을 수 있다
function Spot({
  slot,
  occupant,
  onPick,
  style,
  placed = false,
}: {
  slot: SlotCode;
  occupant: SlotOccupant;
  onPick: () => void;
  style?: CSSProperties;
  placed?: boolean;
}) {
  const sample = occupant.kind === "sample";
  const player = occupant.kind === "retired" ? occupant.player : null;
  const moved = player !== null && outOfPosition(player, slot);
  const label = sample
    ? `${SLOT_LABELS[slot]} 기본 선수 OVR ${occupant.ovr}. 눌러서 선수 넣기`
    : `${SLOT_LABELS[slot]} ${player!.name}${moved ? ", 원래 포지션 아님" : ""}. 눌러서 바꾸기`;
  return (
    <button
      type="button"
      className={`${css.spot} ${placed ? css.placed : ""} ${css.filled} ${sample ? css.sample : ""}`}
      style={style}
      onClick={onPick}
      aria-label={label}
    >
      <span className={css.face} aria-hidden="true">
        {player?.state ? (
          <PlayerAvatar spec={specOfPlayer(player.state.player)} crop={BUST_CROP} className={css.bust} />
        ) : player ? (
          <span className={css.initial}>{player.name.slice(0, 1)}</span>
        ) : (
          <span className={css.plus}>＋</span>
        )}
        {(sample || player?.card) && <span className={css.ovr}>{sample ? occupant.ovr : player!.card!.bestOvr}</span>}
        {moved && <span className={css.moved}>이동</span>}
        {sample && <span className={css.sampleTag}>기본</span>}
      </span>
      <span className={css.name} aria-hidden="true">
        {sample ? "기본 선수" : player!.name}
      </span>
      <span className={css.slotName} aria-hidden="true">
        {SLOT_LABELS[slot]}
      </span>
    </button>
  );
}

function positionText(player: RetiredPlayer): string {
  return player.position ? POSITION_LABELS[player.position] : player.playerType === "batter" ? "타자" : "투수";
}

// 자리를 누르면 뜨는 선수 고르기 팝업
function SlotPicker({
  slot,
  current,
  team: myTeam,
  players,
  onAssign,
  onClose,
}: {
  slot: SlotCode;
  current: RetiredPlayer | null;
  team: MyTeam;
  players: RetiredPlayer[];
  onAssign: (slot: SlotCode, careerId: number | null) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const options = candidatesFor(players, slot);
  const batters = slotGroup(slot) === "lineup";

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  function choose(careerId: number | null) {
    onAssign(slot, careerId);
    dialog.current?.close();
  }

  return (
    <dialog ref={dialog} className={`${modal.dialog} ${css.picker}`} onClose={onClose} aria-labelledby="picker-title">
      <h2 id="picker-title" className={modal.title}>
        {SLOT_LABELS[slot]} 고르기
      </h2>
      <p className={css.hint}>
        {batters ? "타자는 어느 수비 자리에나 설 수 있어요." : "투수는 어느 투수 자리에나 설 수 있어요."} 다른 자리에 있던 선수를 고르면 그 자리는 비어요.
      </p>
      {options.length === 0 ? (
        <p className={css.hint}>{batters ? "은퇴한 타자" : "은퇴한 투수"}가 아직 없어요.</p>
      ) : (
        <ul className={css.options}>
          {options.map((player) => {
            const where = slotOf(myTeam, player.careerId);
            const here = player.careerId === current?.careerId;
            return (
              <li key={player.careerId}>
                <button type="button" className={css.option} aria-pressed={here} onClick={() => choose(player.careerId)}>
                  {player.state ? (
                    <PlayerAvatar spec={specOfPlayer(player.state.player)} crop={BUST_CROP} className={css.optionBust} />
                  ) : (
                    <span className={css.optionEmpty} aria-hidden="true" />
                  )}
                  <span className={css.optionText}>
                    <strong>{player.name}</strong>
                    <span>
                      {positionText(player)} · {player.card ? `OVR ${player.card.bestOvr}` : "OVR 모름"}
                    </span>
                  </span>
                  <span className={css.optionTags}>
                    {here ? (
                      <span className={css.tagHere}>지금 이 자리</span>
                    ) : (
                      where && <span className={css.tagWhere}>지금 {SLOT_LABELS[where]}</span>
                    )}
                    {outOfPosition(player, slot) && <span className={css.tagMoved}>{batters ? "포지션 이동" : "보직 이동"}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className={styles.actions}>
        {current && (
          <button type="button" onClick={() => choose(null)}>
            자리 비우기
          </button>
        )}
        <button type="button" className={styles.primary} onClick={() => dialog.current?.close()}>
          닫기
        </button>
      </div>
    </dialog>
  );
}

// 기록지에 그린 듯한 야구장: 외야 잔디, 내야 흙, 파울선, 베이스, 마운드
export function FieldDrawing() {
  const diamond = `M ${HOME.x} ${HOME.y} L ${FIRST.x} ${FIRST.y} L ${SECOND.x} ${SECOND.y} L ${THIRD.x} ${THIRD.y} Z`;
  return (
    <svg className={css.drawing} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
      {/* 외야 담장 안쪽 잔디: 홈에서 파울 폴까지 45°, 담장은 가운데가 가장 먼 호 */}
      <path className={css.grass} d={`M ${HOME.x} ${HOME.y} L 14 154 A 201.5 201.5 0 0 1 386 154 Z`} />
      <path className={css.track} d="M 14 154 A 201.5 201.5 0 0 1 386 154" />
      {/* 내야 흙: 1루 파울선에서 2루 뒤를 돌아 3루 파울선까지 */}
      <path className={css.dirt} d="M 200 356 L 302.5 237.5 A 103.8 103.8 0 0 0 97.5 237.5 Z" />
      {/* 내야 잔디 */}
      <path className={css.grass} d={`M ${HOME.x} ${HOME.y - 18} L ${FIRST.x - 15} ${FIRST.y} L ${SECOND.x} ${SECOND.y + 15} L ${THIRD.x + 15} ${THIRD.y} Z`} />
      <circle className={css.dirt} cx={MOUND.x} cy={MOUND.y} r={11} />
      <circle className={css.dirt} cx={HOME.x} cy={HOME.y} r={17} />
      {/* 선 */}
      <path className={css.line} d={`M ${HOME.x} ${HOME.y} L 14 154 M ${HOME.x} ${HOME.y} L 386 154`} />
      <path className={css.line} d={diamond} />
      <path className={css.fence} d="M 14 154 A 201.5 201.5 0 0 1 386 154" />
      {/* 베이스와 홈 플레이트 */}
      {[FIRST, SECOND, THIRD].map((base) => (
        <rect key={`${base.x}-${base.y}`} className={css.base} x={base.x - 4} y={base.y - 4} width={8} height={8} transform={`rotate(45 ${base.x} ${base.y})`} />
      ))}
      <path className={css.base} d={`M ${HOME.x - 5} ${HOME.y - 4} h 10 v 4 l -5 5 l -5 -5 Z`} />
    </svg>
  );
}
