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
import { CountryFlag } from "@/components/CountryFlag";
import styles from "@/components/game.module.css";
import { COUNTRIES, SCHOOLS_BY_COUNTRY, schoolCountry } from "@/content/teams";
import { findJapanSchool } from "@/content/japanSchools";
import create from "./create.module.css";

type Props = { input: CreationInput; onChange: (change: Partial<CreationInput>) => void };

// 1단계: 게임에 영향을 주는 선택. 유형 → 포지션 → 아키타입, 이름 (GAME_RULES 3.1)
export function BasicInfoStep({ input, onChange }: Props) {
  const isBatter = input.playerType === "batter";
  const positions = isBatter ? BATTER_POSITIONS : PITCHER_POSITIONS;
  const archetypes = isBatter ? BATTER_ARCHETYPES : PITCHER_ARCHETYPES;
  const country = schoolCountry(input.school);
  const schools = SCHOOLS_BY_COUNTRY[country];

  return (
    <>
      <p className={styles.hint}>
        {country === "JP" ? "고3 시즌에 봄·여름 고시엔을 치르고 일본 드래프트로 진출해요." : "고3 시즌의 전국 대회를 치르고 한국 신인 드래프트에 참가해요."} 만 {START_AGE}세에 프로에 들어가며 잠재력은 무작위로 정해져요.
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
        <legend>국가</legend>
        <div className={create.chips}>
          {COUNTRIES.map((item) => (
            <button
              key={item.code}
              type="button"
              className={country === item.code ? styles.segmentActive : undefined}
              aria-pressed={country === item.code}
              onClick={() => { if(country !== item.code) onChange({ school:SCHOOLS_BY_COUNTRY[item.code][0].code }); }}
            >
              <span className={styles.teamName}><CountryFlag country={item.code} />{item.name}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <label className={styles.field}>
        <span>출신 고등학교</span>
        <select value={input.school} onChange={(event) => onChange({school:event.target.value})}>
          {schools.map((school) => <option key={school.code} value={school.code}>{school.name}{country === "JP" ? ` · ${findJapanSchool(school.code)?.region}` : ""}</option>)}
        </select>
      </label>
      {country === "JP" && <p className={styles.hint}>2026년 여름 고시엔 본선 출전 49교 중에서 골라요. 대진과 성적은 게임이 만들어요.</p>}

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
