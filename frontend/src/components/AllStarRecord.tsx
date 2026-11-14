import type { AllStarRecord as Record } from "@/engine";
import { formatInnings } from "@/lib/stats";

const STATUS = { pending: "참가 결정 전", played: "출전", declined: "참가 사양", injured: "부상으로 불참", unselected: "미선정" };

export function AllStarRecord({ record }: { record?: Record }) {
  if (!record) return null;
  const { batting, pitching } = record;
  return <div>
    <p>올스타 · {record.selection === "starter" ? "선발 선정" : record.selection === "reserve" ? "추천 선수 선정" : "미선정"}{record.selection !== "none" && ` · ${STATUS[record.status]}`}</p>
    {batting && <p>{batting.pa}타석 {batting.ab}타수 {batting.hits}안타 · {batting.hr}홈런 · {batting.bb}볼넷</p>}
    {pitching && <p>{formatInnings(pitching.outs)}이닝 · {pitching.so}탈삼진 · {pitching.hitsAllowed}피안타 · {pitching.runsAllowed}실점</p>}
    {(batting || pitching) && <p>친선 경기 기록은 정규시즌·통산에 합산하지 않아요.</p>}
  </div>;
}
