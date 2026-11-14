import type { Level } from "@/engine";
import Image from "next/image";
import { LEAGUE_LABELS, findTeam, futuresTeamName, leagueOf, teamLabel } from "@/content/teams";
import styles from "./game.module.css";

type Props = {
  code: string;
  // 해외 구단 이름 뒤에 리그를 함께 적는다
  withLeague?: boolean;
  level?: Level;
};

// 엠블럼을 붙인 구단·학교 이름. 그림은 art/render-teams.mjs가 만든다
export function TeamName({ code, withLeague = false, level }: Props) {
  return (
    <span className={styles.teamName}>
      {/* 팝업 안의 작은 그림이 늦게 뜨지 않도록 바로 불러온다 */}
      <Image src={`/teams/${code}.png`} alt="" width={24} height={24} unoptimized loading="eager" className={styles.emblem} />
      {level === "futures" ? futuresTeamName(code) : withLeague ? teamLabel(code) : findTeam(code)?.name}
      {level === "futures" && withLeague && leagueOf(code) !== "KBO" && ` (${LEAGUE_LABELS[leagueOf(code)]})`}
    </span>
  );
}
