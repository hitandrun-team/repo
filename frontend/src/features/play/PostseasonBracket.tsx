import { TeamName } from "@/components/TeamName";
import { POSTSEASON_STAGE_LABELS } from "@/content/labels";
import { seriesWinner, type BracketSeries } from "@/engine";
import modal from "./modal.module.css";

type Props = { bracket: BracketSeries[]; teamCode: string };

// 포스트시즌 대진표. 아래 순위 팀이 올라오는 순서대로 보여 주고, 내 구단이 낀 시리즈를 강조한다
export function PostseasonBracket({ bracket, teamCode }: Props) {
  const champion = bracket.length > 0 ? seriesWinner(bracket[bracket.length - 1]) : null;

  return (
    <div className={modal.bracket}>
      <ol>
        {bracket.map((series) => {
          const winner = seriesWinner(series);
          const mine = series.high === teamCode || series.low === teamCode;
          return (
            <li key={series.stage} className={mine ? modal.seriesMine : undefined}>
              <span className={modal.stage}>{POSTSEASON_STAGE_LABELS[series.stage]}</span>
              <span className={winner === series.low ? modal.seriesWinner : undefined}>
                <TeamName code={series.low} />
              </span>
              <strong className={modal.score}>
                {series.lowWins} : {series.highWins}
              </strong>
              <span className={winner === series.high ? modal.seriesWinner : undefined}>
                <TeamName code={series.high} />
              </span>
            </li>
          );
        })}
      </ol>
      {champion && (
        <p className={modal.champion}>
          우승 <TeamName code={champion} />
        </p>
      )}
    </div>
  );
}
