"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ImportSaveButton } from "@/components/ImportSaveButton";
import styles from "@/components/game.module.css";
import { PLAYER_TYPE_LABELS } from "@/content/labels";
import { PLAYER_TYPES, validateCreationInput, type CreationInput } from "@/engine";
import { specOfInput } from "@/lib/character/avatar";
import { randomAppearance } from "@/lib/character/random";
import { newSeed } from "@/lib/seed";
import { loginAvailable } from "@/features/account/login";
import { useGame } from "@/store/GameProvider";
import { markPendingUpload } from "@/store/pendingUpload";
import { useSession } from "@/store/session";
import { AvatarPreview } from "./AvatarPreview";
import { BasicInfoStep } from "./BasicInfoStep";
import { ConfirmStep } from "./ConfirmStep";
import { CustomizeStep } from "./CustomizeStep";
import create from "./create.module.css";

const STEPS = ["기본 정보", "선수 커스터마이징", "확인"];

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function CreateScreen() {
  const { store, dispatch } = useGame();
  const session = useSession();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [side, setSide] = useState<"right" | "left">("right");
  const [effectsOn, setEffectsOn] = useState(true);
  // 시작을 누른 뒤 경기 화면으로 넘어가는 사이에 "이미 진행 중" 안내가 뜨지 않게 한다
  const [starting, setStarting] = useState(false);
  const reducedMotion = useReducedMotion();
  const { input } = store;
  const spec = useMemo(() => specOfInput(input, side), [input, side]);

  if (!store.ready) return null;

  if (store.game && !starting) {
    return (
      <section className={styles.card}>
        <h1 className={styles.cardTitle}>이미 진행 중인 커리어가 있어요</h1>
        <p className={styles.hint}>새 선수를 만들려면 홈이나 설정에서 지금 커리어를 먼저 지워 주세요.</p>
        <div className={styles.actions}>
          <Link href="/play" className={styles.primaryLink}>
            이어하기
          </Link>
        </div>
      </section>
    );
  }

  const edit = (change: Partial<CreationInput>) => dispatch({ type: "edit", input: change });
  const effects = effectsOn && !reducedMotion;

  function nameIsReady(): boolean {
    const errors = validateCreationInput(input);
    if (errors.length > 0) dispatch({ type: "notice", message: errors.join(" ") });
    return errors.length === 0;
  }

  function start() {
    setStarting(true);
    // 시드는 커리어를 만들 때 한 번만 뽑는다. 이후 결과는 전부 이 시드와 선택 기록으로 정해진다
    dispatch({ type: "create", seed: newSeed() });
    // 이미 로그인했으면 새 커리어를 바로 계정에 올린다 (머리글의 PendingUpload가 처리)
    if (session && loginAvailable()) markPendingUpload();
    router.push("/play");
  }

  function next() {
    if (!nameIsReady()) return;
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    start();
  }

  return (
    <div className={create.creator} data-wide>
      <header className={create.header}>
        <div>
          <h1>선수 생성</h1>
          <p>나만의 선수를 만들어 커리어를 시작하세요.</p>
        </div>
        <ol className={create.steps} aria-label="선수 생성 단계">
          {STEPS.map((label, index) => (
            <li
              key={label}
              className={index === step ? create.stepCurrent : index < step ? create.stepDone : undefined}
              aria-current={index === step ? "step" : undefined}
            >
              <span>{index < step ? "✓" : index + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      </header>

      <div className={create.roles} role="group" aria-label="선수 구분">
        {PLAYER_TYPES.slice()
          .reverse()
          .map((type) => (
            <button
              key={type}
              type="button"
              className={input.playerType === type ? create.roleActive : undefined}
              aria-pressed={input.playerType === type}
              disabled={step === 2}
              onClick={() => edit({ playerType: type })}
            >
              {type === "pitcher" ? "⚾" : "🏏"} {PLAYER_TYPE_LABELS[type]}
            </button>
          ))}
      </div>

      <div className={create.layout}>
        <AvatarPreview
          key={input.playerType}
          spec={spec}
          effects={effects}
          reducedMotion={reducedMotion}
        />

        <section className={create.controls}>
          {step === 0 && <BasicInfoStep input={input} onChange={edit} />}
          {step === 1 && <CustomizeStep input={input} spec={spec} side={side} onSide={setSide} onChange={edit} reducedMotion={reducedMotion} />}
          {step === 2 && <ConfirmStep input={input} />}

          {step === 1 && (
            <div className={styles.actions}>
              <button type="button" onClick={() => edit(randomAppearance())}>
                무작위 생성
              </button>
              <button type="button" onClick={() => dispatch({ type: "edit_reset" })}>
                초기화
              </button>
            </div>
          )}
        </section>
      </div>

      <div className={create.footer}>
        <div className={create.cta}>
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)}>
              이전
            </button>
          )}
          <button type="button" className={styles.primary} disabled={starting} onClick={next}>
            {step === 2 ? "이 선수로 시작하기" : "다음"} ›
          </button>
        </div>
        <div className={create.tip}>
          <p>외형과 폼은 그림만 바뀌고 능력치나 경기 결과에는 영향을 주지 않아요.</p>
          <label>
            <input
              type="checkbox"
              checked={effects}
              disabled={reducedMotion}
              onChange={(event) => setEffectsOn(event.target.checked)}
            />
            특별 연출 미리보기
          </label>
        </div>
        {step === 0 && (
          <div className={styles.actions}>
            <ImportSaveButton onImported={() => router.push("/play")} />
          </div>
        )}
      </div>
    </div>
  );
}
