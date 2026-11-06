import type { ReactNode } from "react";
import { BUST_CROP, PlayerAvatar } from "@/components/PlayerAvatar";
import styles from "@/components/game.module.css";
import {
  BATS,
  BODIES,
  FACES,
  GLOVES,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
  STANCE_LABELS,
  UNIFORMS,
} from "@/content/appearance";
import { BATTING_HAND_LABELS, THROWING_HAND_LABELS } from "@/content/labels";
import { BATTING_HANDS, STANCES, THROWING_HANDS, type CreationInput, type Look } from "@/engine";
import type { AvatarSpec } from "@/lib/character/avatar";
import { DeliveryPicker } from "./DeliveryPicker";
import create from "./create.module.css";

type Props = {
  input: CreationInput;
  spec: AvatarSpec;
  side: "right" | "left";
  onSide: (side: "right" | "left") => void;
  onChange: (change: Partial<CreationInput>) => void;
  reducedMotion: boolean;
};

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className={create.row}>
      <legend>
        {title}
        {note && <small>{note}</small>}
      </legend>
      <div className={create.options}>{children}</div>
    </fieldset>
  );
}

type SwatchProps = { label: string; selected: boolean; colors: string[]; onClick: () => void };

function Swatch({ label, selected, colors, onClick }: SwatchProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={selected}
      className={`${create.swatch} ${selected ? create.swatchActive : ""}`}
      onClick={onClick}
    >
      {colors.map((value) => (
        <span key={value} style={{ background: value }} />
      ))}
    </button>
  );
}

type ChipsProps<T extends string> = {
  values: readonly T[];
  labels: Record<T, string>;
  selected: T;
  onSelect: (value: T) => void;
};

function Chips<T extends string>({ values, labels, selected, onSelect }: ChipsProps<T>) {
  return values.map((value) => (
    <button
      key={value}
      type="button"
      className={selected === value ? styles.segmentActive : undefined}
      aria-pressed={selected === value}
      onClick={() => onSelect(value)}
    >
      {labels[value]}
    </button>
  ));
}

// 2단계: 외형과 장비. 경기 결과에는 영향이 없다
export function CustomizeStep({ input, spec, side, onSide, onChange, reducedMotion }: Props) {
  const { look, gear, playerType } = input;
  const isBatter = playerType === "batter";
  const setLook = (change: Partial<Look>) => onChange({ look: { ...look, ...change } });
  const setBatter = (change: Partial<typeof gear.batter>) => onChange({ gear: { ...gear, batter: { ...gear.batter, ...change } } });
  const setPitcher = (change: Partial<typeof gear.pitcher>) => onChange({ gear: { ...gear, pitcher: { ...gear.pitcher, ...change } } });
  const headWith = (change: Partial<Look>): AvatarSpec => ({ ...spec, left: false, look: { ...look, ...change } });

  return (
    <>
      <Group title="피부 톤">
        {SKIN_TONES.map((tone, skin) => (
          <Swatch key={tone.label} label={tone.label} selected={look.skin === skin} colors={[tone.ramp[1]]} onClick={() => setLook({ skin })} />
        ))}
      </Group>

      <Group title="헤어스타일">
        {HAIR_STYLES.map((style, hair) => (
          <button
            key={style.label}
            type="button"
            title={style.label}
            aria-label={style.label}
            aria-pressed={look.hair === hair}
            className={`${create.thumb} ${look.hair === hair ? create.swatchActive : ""}`}
            onClick={() => setLook({ hair })}
          >
            <PlayerAvatar spec={headWith({ hair })} crop={BUST_CROP} className={create.thumbAvatar} />
          </button>
        ))}
      </Group>

      <Group title="머리색">
        {HAIR_COLORS.map((tone, hairColor) => (
          <Swatch key={tone.label} label={tone.label} selected={look.hairColor === hairColor} colors={[tone.ramp[1]]} onClick={() => setLook({ hairColor })} />
        ))}
      </Group>

      <Group title="얼굴">
        {FACES.map((item, faceIndex) => (
          <button
            key={item.label}
            type="button"
            className={look.face === faceIndex ? styles.segmentActive : undefined}
            aria-pressed={look.face === faceIndex}
            onClick={() => setLook({ face: faceIndex })}
          >
            {item.label}
          </button>
        ))}
      </Group>

      <Group title="체형">
        {BODIES.map((item, body) => (
          <button
            key={item.label}
            type="button"
            className={look.body === body ? styles.segmentActive : undefined}
            aria-pressed={look.body === body}
            onClick={() => setLook({ body })}
          >
            {item.label}
          </button>
        ))}
      </Group>

      <Group title="유니폼" note="팀 컬러">
        {UNIFORMS.map((uniform, index) => (
          <Swatch
            key={uniform.label}
            label={uniform.label}
            selected={look.uniform === index}
            colors={[uniform.jersey[1], uniform.trim[1]]}
            onClick={() => setLook({ uniform: index })}
          />
        ))}
      </Group>

      <Group title="등번호">
        <div className={create.stepper}>
          <button type="button" aria-label="등번호 내리기" onClick={() => setLook({ number: (look.number + 99) % 100 })}>
            ‹
          </button>
          <output aria-live="polite">{String(look.number).padStart(2, "0")}</output>
          <button type="button" aria-label="등번호 올리기" onClick={() => setLook({ number: (look.number + 1) % 100 })}>
            ›
          </button>
        </div>
      </Group>

      {isBatter ? (
        <>
          <Group title="타격 손">
            <Chips values={BATTING_HANDS} labels={BATTING_HAND_LABELS} selected={input.bats} onSelect={(bats) => onChange({ bats })} />
          </Group>
          {input.bats === "switch" && (
            <Group title="미리보기 타석">
              <Chips values={["right", "left"] as const} labels={{ right: "우타석", left: "좌타석" }} selected={side} onSelect={onSide} />
            </Group>
          )}
          <Group title="송구 손">
            <Chips values={THROWING_HANDS} labels={THROWING_HAND_LABELS} selected={input.throws} onSelect={(throws) => onChange({ throws })} />
          </Group>
          <Group title="타격폼">
            <Chips values={STANCES} labels={STANCE_LABELS} selected={gear.batter.stance} onSelect={(stance) => setBatter({ stance })} />
          </Group>
          <Group title="배트">
            {BATS.map((item, bat) => (
              <Swatch key={item.label} label={item.label} selected={gear.batter.bat === bat} colors={[item.ramp[1]]} onClick={() => setBatter({ bat })} />
            ))}
          </Group>
        </>
      ) : (
        <>
          <Group title="투구 손">
            <Chips values={THROWING_HANDS} labels={THROWING_HAND_LABELS} selected={input.throws} onSelect={(throws) => onChange({ throws })} />
          </Group>
          <Group title="타격 손">
            <Chips values={BATTING_HANDS} labels={BATTING_HAND_LABELS} selected={input.bats} onSelect={(bats) => onChange({ bats })} />
          </Group>
          <Group title="투구폼">
            <DeliveryPicker spec={spec} reducedMotion={reducedMotion} selected={gear.pitcher.delivery} onSelect={(delivery) => setPitcher({ delivery })} />
          </Group>
          <Group title="글러브">
            {GLOVES.map((item, glove) => (
              <Swatch key={item.label} label={item.label} selected={gear.pitcher.glove === glove} colors={[item.ramp[1]]} onClick={() => setPitcher({ glove })} />
            ))}
          </Group>
        </>
      )}
    </>
  );
}
