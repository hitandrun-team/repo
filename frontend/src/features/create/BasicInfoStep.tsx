import { ARCHETYPE_HINTS, ARCHETYPE_LABELS, POSITION_LABELS } from "@/content/labels";
import {
  BATTER_ARCHETYPES,
  BATTER_POSITIONS,
  NAME_MAX_LENGTH,
  PITCHER_ARCHETYPES,
  PITCHER_POSITIONS,
  START_AGE,
  type CreationInput,
} from "@/engine";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { SCHOOLS } from "@/content/teams";
import create from "./create.module.css";

type Props = { input: CreationInput; onChange: (change: Partial<CreationInput>) => void };

// 1단계: 게임에 영향을 주는 선택. 유형 → 포지션 → 아키타입, 이름 (GAME_RULES 3.1)
export function BasicInfoStep({ input, onChange }: Props) {
  const isBatter = input.playerType === "batter";
  const positions = isBatter ? BATTER_POSITIONS : PITCHER_POSITIONS;
  const archetypes = isBatter ? BATTER_ARCHETYPES : PITCHER_ARCHETYPES;

  return (
    <>
      <p className={styles.hint}>
        고3 시즌의 전국 대회를 치르고, 신인 드래프트에서 뽑힌 구단으로 만 {START_AGE}세에 프로에 들어가요. 잠재력은 무작위로 정해져요.
      </p>

      <label className={styles.field}>
        <span>이름</span>
        <input
          value={input.name}
          maxLength={NAME_MAX_LENGTH}
          placeholder="한글, 영문, 숫자 2~12글자"
          onChange={(event) => onChange({ name: event.target.value })}
        />
      </label>

      <fieldset className={create.group}>
        <legend>출신 고등학교</legend>
        <div className={create.schools}>
          {SCHOOLS.map((school) => (
            <button
              key={school.code}
              type="button"
              className={input.school === school.code ? styles.segmentActive : undefined}
              aria-pressed={input.school === school.code}
              onClick={() => onChange({ school: school.code })}
            >
              <TeamName code={school.code} />
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={create.group}>
        <legend>{isBatter ? "포지션" : "보직"}</legend>
        <div className={create.chips}>
          {positions.map((position) => (
            <button
              key={position}
              type="button"
              className={input.position === position ? styles.segmentActive : undefined}
              aria-pressed={input.position === position}
              onClick={() => onChange({ position })}
            >
              {POSITION_LABELS[position]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={create.group}>
        <legend>선수 유형</legend>
        <div className={create.archetypes}>
          {archetypes.map((archetype) => (
            <button
              key={archetype}
              type="button"
              className={input.archetype === archetype ? styles.segmentActive : undefined}
              aria-pressed={input.archetype === archetype}
              onClick={() => onChange({ archetype })}
            >
              <strong>{ARCHETYPE_LABELS[archetype]}</strong>
              <small>{ARCHETYPE_HINTS[archetype]}</small>
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
