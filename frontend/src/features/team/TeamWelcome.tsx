"use client";

import Link from "next/link";
import { useState } from "react";
import { BUST_CROP, PlayerAvatar } from "@/components/PlayerAvatar";
import styles from "@/components/game.module.css";
import { DEFAULT_BATTER_GEAR, DEFAULT_LOOK, DEFAULT_PITCHER_GEAR } from "@/content/appearance";
import { beginGoogleLogin, loginAvailable } from "@/features/account/login";
import { type AvatarSpec } from "@/lib/character/avatar";
import { BULLPEN_SLOTS, LINEUP_SLOTS, ROTATION_SLOTS, SLOT_LABELS, type SlotCode } from "@/lib/myTeam";
import { FIELD_SPOTS, FieldDrawing } from "./TeamField";
import field from "./field.module.css";
import css from "./welcome.module.css";

// 외형만 있는 예시다. 실제 커리어나 구단을 만들거나 저장하지 않는다.
const EXAMPLE_BATTER: AvatarSpec = { playerType: "batter", look: { ...DEFAULT_LOOK, uniform: 0, hair: 9 }, gear: DEFAULT_BATTER_GEAR, left: false };
const EXAMPLE_PITCHER: AvatarSpec = { playerType: "pitcher", look: { ...DEFAULT_LOOK, uniform: 0, hair: 3, skin: 2, number: 18 }, gear: DEFAULT_PITCHER_GEAR, left: false };
const EXAMPLES: Partial<Record<SlotCode, AvatarSpec>> = { CF: EXAMPLE_BATTER, SS: EXAMPLE_BATTER, SP1: EXAMPLE_PITCHER, C: EXAMPLE_BATTER };

type Props = {
  mode: "login" | "offline" | "empty" | "error" | "expired";
  message?: string;
  onRetry?: () => void;
  // 은퇴 선수가 없어도 기본 선수로 구단을 꾸며 볼 수 있게 관리 화면을 연다 (mode "empty")
  onManage?: () => void;
};

export function TeamWelcome({ mode, message, onRetry, onManage }: Props) {
  const [error, setError] = useState<string | null>(null);
  const needsLogin = mode === "login" || mode === "expired";
  const canLogin = needsLogin && loginAvailable();

  return (
    <div className={css.welcome}>
      {(mode === "expired" || mode === "error") && (
        <div className={css.notice} role="status">
          <div>
            <strong>{mode === "expired" ? "계정 연결을 다시 확인해 주세요" : "구단 기록을 불러오지 못했어요"}</strong>
            <p>{mode === "expired" ? "다시 로그인해서 계정에 보관한 선수들을 확인해요." : message}</p>
          </div>
          {onRetry && <button type="button" onClick={onRetry}>다시 불러오기</button>}
        </div>
      )}

      <section className={css.hero} aria-labelledby="team-welcome-title">
        <div className={css.story}>
          <div className={css.clubMark} aria-hidden="true">H<span>내 구단</span></div>
          <p className={css.eyebrow}>당신이 키운 선수들의 다음 무대</p>
          <h2 id="team-welcome-title" className={css.title}>커리어는 끝나도,<br />우리 팀은 계속돼요.</h2>
          <p className={css.lead}>첫 안타를 치던 신인도, 마지막 공을 던진 에이스도.<br />은퇴한 내 선수들을 한 팀에서 다시 만나요.</p>
          <div className={css.actions}>
            {canLogin ? (
              <button type="button" className={styles.primary} onClick={() => setError(beginGoogleLogin("/team"))}>구글로 로그인하고 구단 만들기</button>
            ) : mode === "empty" && onManage ? (
              <button type="button" className={styles.primary} onClick={onManage}>내 구단 관리하기</button>
            ) : (
              <Link href="/play" className={styles.primaryLink}>내 선수 키우러 가기</Link>
            )}
            <Link href="/guide" className={css.guideLink}>게임 가이드 보기 <span aria-hidden="true">→</span></Link>
          </div>
          {error && <p className={styles.bad} role="alert">{error}</p>}
          <p className={css.accountNote}>
            {mode === "empty" ? "아직 은퇴 선수가 없어요. 커리어를 마치고 계정에 보관하면 명단에 들어와요."
              : mode === "error" ? "기록을 불러온 뒤 내 구단을 편집할 수 있어요."
                : canLogin ? "계정에 보관된 은퇴 선수들로 내 구단을 꾸릴 수 있어요."
                  : "지금은 계정 연결을 사용할 수 없어요. 구단 미리보기는 아래에서 둘러볼 수 있어요."}
          </p>
        </div>
        <LineupPreview />
      </section>

      <section className={css.journey} aria-labelledby="team-journey-title">
        <div className={css.sectionHead}>
          <h2 id="team-journey-title">한 명의 커리어가, 하나의 구단으로</h2>
          <p>내 선수들로 채워 가는 세 가지 즐거움</p>
        </div>
        <ol className={css.steps}>
          <li>
            <span className={css.stepNumber}>01</span>
            <h3>우리 팀의 이름을 달아요</h3>
            <p>구단 이름과 색을 정하고, 원하는 사진으로 엠블럼을 꾸며요.</p>
            <div className={css.identitySample} aria-hidden="true"><span>H</span><div><strong>나의 드림팀</strong><small>내가 만드는 구단의 첫인상</small></div></div>
          </li>
          <li>
            <span className={css.stepNumber}>02</span>
            <h3>기억에 남는 선수들을 모아요</h3>
            <p>계정에 보관한 은퇴 선수의 커리어 카드와 수상을 다시 꺼내 봐요.</p>
            <div className={css.cardSample} aria-hidden="true"><PlayerAvatar spec={EXAMPLE_PITCHER} crop={BUST_CROP} className={css.cardAvatar} /><div><strong>은퇴 선수 컬렉션</strong><small>커리어 · 수상 · 최고 OVR</small></div></div>
          </li>
          <li>
            <span className={css.stepNumber}>03</span>
            <h3>나만의 라인업을 완성해요</h3>
            <p>야구장 자리에 선수를 세우고 선발 로테이션과 불펜까지 구성해요.</p>
            <dl className={css.rosterCounts}>
              <div><dt>타선</dt><dd>{LINEUP_SLOTS.length}<small>명</small></dd></div>
              <div><dt>선발</dt><dd>{ROTATION_SLOTS.length}<small>명</small></dd></div>
              <div><dt>불펜</dt><dd>{BULLPEN_SLOTS.length}<small>명</small></dd></div>
            </dl>
          </li>
        </ol>
        <p className={css.footnote}>내 구단은 선수 수집과 배치를 즐기는 공간이에요. 구단 간 경기는 진행하지 않아요.</p>
      </section>
    </div>
  );
}

function LineupPreview() {
  const [selected, setSelected] = useState<SlotCode>("SP1");
  return (
    <section className={css.preview} aria-labelledby="team-preview-title">
      <div className={css.previewHead}>
        <h3 id="team-preview-title">우리 팀의 다음 라인업</h3>
        <span>미리보기</span>
      </div>
      <p className={css.previewHint}>포지션을 눌러 구성을 살펴보세요.</p>
      <div className={`${field.field} ${css.previewField}`}>
        <FieldDrawing />
        {FIELD_SPOTS.map(({ slot, x, y }) => (
          <button key={slot} type="button" className={css.position} style={{ left: `${x / 4}%`, top: `${y / 4.3}%` }} aria-label={`${SLOT_LABELS[slot]} 배치 미리보기`} aria-pressed={selected === slot} onClick={() => setSelected(slot)}>
            <span className={css.positionFace} aria-hidden="true">
              {EXAMPLES[slot] ? <PlayerAvatar spec={EXAMPLES[slot]} crop={BUST_CROP} className={css.previewAvatar} /> : <span>+</span>}
            </span>
            <span className={css.positionLabel}>{slot === "SP1" ? "선발" : slot}</span>
          </button>
        ))}
      </div>
      <div className={css.selection} aria-live="polite" aria-atomic="true">
        <strong>{SLOT_LABELS[selected]}</strong>
        <p>{selected === "SP1" ? "은퇴한 투수로 우리 팀의 마운드를 채워요."
          : selected === "DH" ? "수비 위치 없이 타선에 설 타자를 골라요."
            : "은퇴한 타자를 골라 이 자리에 세울 수 있어요."}</p>
      </div>
      <p className={css.previewNote}>그림 속 선수는 예시예요. 실제 명단은 계정의 은퇴 선수로 채워요.</p>
    </section>
  );
}
