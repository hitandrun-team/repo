import { BUST_CROP, PlayerAvatar } from "@/components/PlayerAvatar";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { findAward } from "@/content/awards";
import { POSITION_LABELS, RETIRE_REASON_LABELS } from "@/content/labels";
import type { GameState, SeasonRecord } from "@/engine";
import { specOfPlayer } from "@/lib/character/avatar";
import css from "./careerHead.module.css";

function levelText(season: SeasonRecord): string {
  if (season.champion) return "우승";
  if (season.postseason) return "가을야구";
  return season.level === "first_team" ? "1군" : "퓨처스";
}

// 커리어 머리칸. 이름과 지금 OVR 아래에 기록지처럼 시즌마다 한 칸씩 적는다.
// 칸에는 시즌 끝 OVR, 진한 글자는 1군, 브론즈 점은 수상, 빨간 실밥 밑줄은 지금 진행 중인 시즌이다
export function CareerHead({ game }: { game: GameState }) {
  const { history } = game;
  const best = Math.max(game.ovr, ...history.map((season) => season.ovrEnd));
  const playing =
    game.careerStatus === "active" && game.seasonNo > history.length;

  return (
    <section className={`${styles.card} ${css.head}`}>
      <div className={css.top}>
        <PlayerAvatar
          spec={specOfPlayer(game.player)}
          crop={BUST_CROP}
          className={styles.bust}
        />
        <div className={css.identity}>
          <p className={css.overline}>
            {game.retireReason
              ? `${RETIRE_REASON_LABELS[game.retireReason]} · 만 ${game.age}세`
              : `현역 · 만 ${game.age}세`}
          </p>
          <h1 className={css.name}>{game.player.name}</h1>
          <p className={css.meta}>
            {POSITION_LABELS[game.player.position]} ·{" "}
            <TeamName code={game.teamCode} withLeague /> ·{" "}
            <TeamName code={game.player.school} /> 출신
          </p>
        </div>
        <p className={css.ovr}>
          <span>OVR</span>
          <strong>{game.ovr}</strong>
          <small>최고 {best}</small>
        </p>
      </div>

      {(history.length > 0 || playing) && (
        <ol className={css.seasons} aria-label="시즌별 OVR">
          {history.map((season) => {
            const awards = season.awards.flatMap(
              (code) => findAward(code)?.name ?? [],
            );
            return (
              <li
                key={season.seasonNo}
                className={
                  season.level === "first_team" ? css.first : undefined
                }
                title={awards.length > 0 ? awards.join(", ") : undefined}
              >
                <span className={css.year}>{season.year}</span>
                <strong>{season.ovrEnd}</strong>
                <span className={css.level}>{levelText(season)}</span>
                {awards.length > 0 && (
                  <i
                    className={css.award}
                    aria-label={`수상 ${awards.join(", ")}`}
                  />
                )}
              </li>
            );
          })}
          {playing && (
            <li
              className={`${css.current} ${game.level === "first_team" ? css.first : ""}`}
            >
              <span className={css.year}>{game.year}</span>
              <strong>{game.ovr}</strong>
              <span className={css.level}>진행 중</span>
            </li>
          )}
        </ol>
      )}
    </section>
  );
}
