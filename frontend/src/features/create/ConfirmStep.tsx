import {
  BATS,
  BODIES,
  DELIVERY_LABELS,
  GLOVES,
  HAIR_STYLES,
  UNIFORMS,
} from "@/content/appearance";
import {
  ARCHETYPE_LABELS,
  BATTING_HAND_LABELS,
  PLAYER_TYPE_LABELS,
  POSITION_LABELS,
  THROWING_HAND_LABELS,
} from "@/content/labels";
import type { CreationInput } from "@/engine";
import styles from "@/components/game.module.css";
import { COUNTRIES, findTeam, schoolCountry } from "@/content/teams";
import create from "./create.module.css";

// 3단계: 시작하기 전에 고른 내용을 한 번 더 보여 준다
export function ConfirmStep({ input }: { input: CreationInput }) {
  const { look, gear, playerType } = input;
  const isBatter = playerType === "batter";
  const rows: [string, string][] = [
    ["이름", input.name.trim()],
    ["국가", COUNTRIES.find((country) => country.code === schoolCountry(input.school))!.name],
    ["구분", `${PLAYER_TYPE_LABELS[playerType]} · ${POSITION_LABELS[input.position]}`],
    ["선수 유형", ARCHETYPE_LABELS[input.archetype]],
    ["투타", `${THROWING_HAND_LABELS[input.throws]}${BATTING_HAND_LABELS[input.bats]}`],
    ["출신 학교", findTeam(input.school)?.name ?? ""],
    ["등번호", String(look.number).padStart(2, "0")],
    ["유니폼", UNIFORMS[look.uniform].label],
    ["외형", `${HAIR_STYLES[look.hair].label} · ${BODIES[look.body].label}`],
    isBatter
      ? ["배트", BATS[gear.batter.bat].label]
      : ["투구", `${DELIVERY_LABELS[gear.pitcher.delivery]} · ${GLOVES[gear.pitcher.glove].label}`],
  ];

  return (
    <>
      <p className={styles.hint}>시작하면 이름과 선수 유형은 바꿀 수 없어요. 잠재력은 시작할 때 정해져요.</p>
      <dl className={create.summary}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
