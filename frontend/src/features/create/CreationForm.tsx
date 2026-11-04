import {
  ARCHETYPE_LABELS,
  BATTING_HAND_LABELS,
  PLAYER_TYPE_LABELS,
  POSITION_LABELS,
  THROWING_HAND_LABELS,
} from "@/content/labels";
import {
  BATTER_ARCHETYPES,
  BATTER_POSITIONS,
  BATTING_HANDS,
  NAME_MAX_LENGTH,
  PITCHER_ARCHETYPES,
  PITCHER_POSITIONS,
  PLAYER_TYPES,
  START_AGE,
  THROWING_HANDS,
  type CreationInput,
} from "@/engine";
import styles from "@/components/game.module.css";

type Props = {
  input: CreationInput;
  onChange: (change: Partial<CreationInput>) => void;
  onCreate: () => void;
};

// 선수 생성: 유형 → 포지션 → 아키타입 → 투타 방향 → 이름 (GAME_RULES 3.1)
export function CreationForm({ input, onChange, onCreate }: Props) {
  const isBatter = input.playerType === "batter";
  const positions = isBatter ? BATTER_POSITIONS : PITCHER_POSITIONS;
  const archetypes = isBatter ? BATTER_ARCHETYPES : PITCHER_ARCHETYPES;

  return (
    <form
      className={styles.card}
      onSubmit={(event) => {
        event.preventDefault();
        onCreate();
      }}
    >
      <h2 className={styles.cardTitle}>선수 만들기</h2>
      <p className={styles.hint}>만 {START_AGE}세 고졸 신인으로 시작해요. 출신 학교와 잠재력은 무작위로 정해져요.</p>

      <fieldset className={styles.field}>
        <legend>선수 유형</legend>
        <div className={styles.segmented}>
          {PLAYER_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={input.playerType === type ? styles.segmentActive : styles.segment}
              aria-pressed={input.playerType === type}
              onClick={() => onChange({ playerType: type })}
            >
              {PLAYER_TYPE_LABELS[type]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className={styles.fieldRow}>
        <label className={styles.field}>
          <span>{isBatter ? "포지션" : "보직"}</span>
          <select value={input.position} onChange={(event) => onChange({ position: event.target.value as CreationInput["position"] })}>
            {positions.map((position) => (
              <option key={position} value={position}>
                {POSITION_LABELS[position]}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>아키타입</span>
          <select
            value={input.archetype}
            onChange={(event) => onChange({ archetype: event.target.value as CreationInput["archetype"] })}
          >
            {archetypes.map((archetype) => (
              <option key={archetype} value={archetype}>
                {ARCHETYPE_LABELS[archetype]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={styles.fieldRow}>
        <label className={styles.field}>
          <span>투구·송구</span>
          <select value={input.throws} onChange={(event) => onChange({ throws: event.target.value as CreationInput["throws"] })}>
            {THROWING_HANDS.map((hand) => (
              <option key={hand} value={hand}>
                {THROWING_HAND_LABELS[hand]}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>타격</span>
          <select value={input.bats} onChange={(event) => onChange({ bats: event.target.value as CreationInput["bats"] })}>
            {BATTING_HANDS.map((hand) => (
              <option key={hand} value={hand}>
                {BATTING_HAND_LABELS[hand]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className={styles.field}>
        <span>이름</span>
        <input
          value={input.name}
          maxLength={NAME_MAX_LENGTH}
          placeholder="한글, 영문, 숫자 2~12글자"
          onChange={(event) => onChange({ name: event.target.value })}
        />
      </label>

      <button type="submit" className={styles.primary}>
        커리어 시작
      </button>
    </form>
  );
}
