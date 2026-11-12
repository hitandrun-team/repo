import Link from "next/link";
import { TeamName } from "@/components/TeamName";
import { AWARDS, type AwardContent } from "@/content/awards";
import { SCHOOL_AWARDS, TOURNAMENTS, TOURNAMENT_ROUNDS } from "@/content/highSchool";
import { PHASE_LABELS } from "@/content/labels";
import { NEWS } from "@/content/news";
import { LEAGUE_CODES, LEAGUE_LABELS, LEAGUE_TEAMS, type LeagueCode } from "@/content/teams";
import { TRAINING } from "@/content/tuning";
import { FORCED_RETIREMENT_AGE, PHASES, RETIREMENT_RECOMMEND_AGE, START_AGE } from "@/engine";
import { NewsList } from "@/features/home/HomeSections";
import home from "@/features/home/home.module.css";
import guide from "./guide.module.css";

// 숫자와 이름은 콘텐츠 파일과 규칙 값에서 가져온다. 게임을 바꾸면 가이드도 저절로 맞춰진다
const STEPS = [
  {
    title: "선수 만들기",
    text: "이름, 타자·투수, 포지션, 아키타입(훈련이 잘 되는 능력치), 투타 방향, 출신 고등학교, 외형을 정해요. 잠재력(최대 OVR)은 시작할 때 정해져요.",
  },
  {
    title: "고3 시즌",
    text: `만 ${START_AGE - 1}세 고3으로 시작해 겨울 훈련 → 봄 대회 → 여름 훈련 → 가을 대회를 치러요. 전국 대회는 ${TOURNAMENT_ROUNDS[0]}부터 지면 끝나는 토너먼트예요.`,
  },
  {
    title: "신인 드래프트",
    text: "대회 성적과 OVR, 잠재력으로 순위가 정해지고 그해 순위가 낮은 팀부터 뽑아요. 계약금이 첫 자금이 되고, 1라운드에 뽑히면 1군에서 시작해요.",
  },
  {
    title: "프로 시즌",
    text: `${PHASES.map((phase) => PHASE_LABELS[phase]).join(" → ")} 순서로 흘러가요. 스프링캠프와 올스타 브레이크에서 훈련 ${TRAINING.perHub}회를 능력치에 나눠 쓰고, 올스타 브레이크에는 특별 훈련 ${TRAINING.specialAtAllstar}회가 더 있어요. 같은 때 상점도 열려요.`,
  },
  {
    title: "이벤트와 부상",
    text: "경기를 치르다 보면 이벤트가 생겨 선택을 해야 해요. 고른 답에 따라 능력치와 상태가 달라지고, 무리하면 부상으로 경기에 빠질 수 있어요.",
  },
  {
    title: "연봉, 수상, 이적",
    text: "시즌 결산에서 순위표와 수상, 연봉을 정리해요. 계약이 끝나면 재계약하거나 다른 구단의 제안을 받아 옮길 수 있고, 실력이 쌓이면 일본·미국 리그에서도 제안이 와요. 나이가 들어 자리를 잃으면 대만 리그가 기회를 줘요.",
  },
  {
    title: "은퇴",
    text: `프로 시즌을 마친 결산에서는 언제든 스스로 은퇴할 수 있어요. 만 ${RETIREMENT_RECOMMEND_AGE}세부터는 구단이 결산마다 은퇴를 권하고, 만 ${FORCED_RETIREMENT_AGE}세가 되면 은퇴해요. 은퇴하면 커리어 카드로 기록이 정리되고 이미지로 저장할 수 있어요.`,
  },
];

const LEAGUE_NOTES: Record<LeagueCode, string> = {
  KBO: "처음 뛰는 리그예요. 1군과 퓨처스(2군)가 있고, 시즌 성적에 따라 오르내려요.",
  CPBL: "한국보다 조금 쉬운 리그예요. 구단이 6개라 3위까지 가을야구에 나가요. 한국에서 자리를 잃은 베테랑에게 주전 제안이 와요.",
  NPB: "한국보다 수준이 높아 성적 기준도 높아요. OVR이 높으면 제안이 와요.",
  MLB: "가장 높은 무대예요. 아메리칸·내셔널 리그로 나뉘어 순위를 다투고, 가을에는 월드시리즈가 열려요.",
};

// 수상 묶음. 같은 이름(투수·타자 베스트 나인 등)은 하나로 보여 준다
function awardNames(filter: (award: AwardContent) => boolean): string[] {
  return [...new Set(AWARDS.filter(filter).map((award) => award.name))];
}

const AWARD_GROUPS = [
  { title: "1군 타자", names: awardNames((award) => award.level === "first_team" && award.role === "batter" && !award.scope) },
  { title: "1군 투수", names: awardNames((award) => award.level === "first_team" && award.role === "pitcher" && !award.scope) },
  { title: "포스트시즌", names: awardNames((award) => award.scope === "postseason") },
  { title: "퓨처스", names: awardNames((award) => award.level === "futures") },
].filter((group) => group.names.length > 0);

const HALF_LABELS = { first_half: "봄", second_half: "가을" } as const;

export function GuideScreen() {
  return (
    <>
      <section className={guide.head}>
        <p className={home.overline}>게임 가이드</p>
        <h1>히트앤런은 이렇게 흘러가요</h1>
        <nav className={guide.toc} aria-label="가이드 목차">
          <a href="#flow">진행 순서</a>
          <a href="#leagues">리그와 구단</a>
          <a href="#school">고3 전국 대회</a>
          <a href="#awards">수상과 타이틀</a>
          <a href="#news">업데이트 소식</a>
        </nav>
      </section>

      <section id="flow" className={home.panel}>
        <h2 className={home.panelTitle}>진행 순서</h2>
        <ol className={guide.steps}>
          {STEPS.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="leagues" className={home.panel}>
        <h2 className={home.panelTitle}>리그와 구단</h2>
        {LEAGUE_CODES.map((league) => (
          <div key={league} className={guide.league}>
            <h3>
              {LEAGUE_LABELS[league]} <span>{LEAGUE_TEAMS[league].length}개 구단</span>
            </h3>
            <p>{LEAGUE_NOTES[league]}</p>
            <ul className={guide.teams}>
              {LEAGUE_TEAMS[league].map((team) => (
                <li key={team.code}>
                  <TeamName code={team.code} />
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className={guide.note}>구단은 실제 프로야구 구단을 참고해 만들었고, 엠블럼은 직접 그렸어요.</p>
      </section>

      <section id="school" className={home.panel}>
        <h2 className={home.panelTitle}>고3 전국 대회</h2>
        <ul className={guide.tournaments}>
          {TOURNAMENTS.map((tournament) => (
            <li key={tournament.code}>
              <span className={home.chip}>{HALF_LABELS[tournament.half]}</span>
              <strong>{tournament.name}</strong>
            </li>
          ))}
        </ul>
        <p className={guide.text}>
          {TOURNAMENT_ROUNDS.join(" → ")}. 지면 그 대회는 끝나고, 다섯 판을 모두 이기면 우승이에요. 대회마다{" "}
          {SCHOOL_AWARDS.map((award) => award.name).join("·")}을 줘요. 최우수선수상은 우승한 팀에서만 나와요.
        </p>
      </section>

      <section id="awards" className={home.panel}>
        <h2 className={home.panelTitle}>수상과 타이틀</h2>
        <p className={guide.text}>
          홈런왕·타격왕 같은 타이틀은 시즌마다 정해지는 리그 1위 경쟁자의 기록과 겨뤄요. 시즌 결산의 &quot;타이틀 경쟁&quot;에서 내 기록과
          경쟁자 기록을 함께 볼 수 있어요.
        </p>
        {AWARD_GROUPS.map((group) => (
          <div key={group.title} className={guide.awardGroup}>
            <h3>{group.title}</h3>
            <ul className={guide.chips}>
              {group.names.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section id="news" className={home.panel}>
        <h2 className={home.panelTitle}>업데이트 소식</h2>
        <NewsList items={NEWS} withSummary />
      </section>

      <div className={guide.back}>
        <Link href="/" className={home.more}>
          ← 처음 화면으로
        </Link>
      </div>
    </>
  );
}
