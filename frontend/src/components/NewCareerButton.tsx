"use client";

import { useRouter } from "next/navigation";
import { useGame } from "@/store/GameProvider";
import styles from "./game.module.css";

// 은퇴한 뒤 새 선수를 만들러 간다. 세이브 칸이 하나뿐이라 지금 기록이 지워지므로 한 번 묻는다
export function NewCareerButton() {
  const { deleteCareer } = useGame();
  const router = useRouter();

  function start() {
    if (!window.confirm("지금 커리어 기록을 지우고 새 선수를 만들까요? 되돌릴 수 없어요.")) return;
    deleteCareer();
    router.push("/create");
  }

  return (
    <button type="button" className={styles.primary} onClick={start}>
      새 커리어 시작하기
    </button>
  );
}
