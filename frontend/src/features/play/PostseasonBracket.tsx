import { TeamName } from "@/components/TeamName";
import { POSTSEASON_STAGE_LABELS } from "@/content/labels";
import { CONFERENCE_LABELS, JAPAN_GROUP_LABELS, conferenceOf, japanConferenceOf } from "@/content/teams";
import { seriesWinner, type BracketSeries } from "@/engine";
import modal from "./modal.module.css";

type Props = { bracket: BracketSeries[]; teamCode: string };

// 미국 리그는 두 리그가 같은 단계를 따로 치러서 어느 리그인지 함께 적는다
function stageLabel({ stage, high, low }: BracketSeries): string {
  const japan = japanConferenceOf(high);
  if (stage.startsWith("npb_") && japan) return `${JAPAN_GROUP_LABELS[japan]} ${POSTSEASON_STAGE_LABELS[stage]}`;
  const conference = conferenceOf(high);
  const sameConference = conference && conference === conferenceOf(low);
  return sameConference ? `${CONFERENCE_LABELS[conference].replace(" 리그", "")} ${POSTSEASON_STAGE_LABELS[stage]}` : POSTSEASON_STAGE_LABELS[stage];
}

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
            <li key={`${series.stage}-${series.high}`} className={mine ? modal.seriesMine : undefined}>
              <span className={modal.stage}>{stageLabel(series)}</span>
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
