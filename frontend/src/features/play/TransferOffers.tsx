"use client";

import { useEffect, useRef, type SyntheticEvent } from "react";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { CONFERENCE_LABELS, LEAGUE_LABELS, conferenceOf, leagueOf } from "@/content/teams";
import { currentContract, offerReason, renewalOffer, teamOvr, type Action, type GameState, type TransferOffer } from "@/engine";
import { formatSalary } from "@/lib/stats";
import modal from "./modal.module.css";

// 미국 리그는 소속 리그 안의 순위라서 어느 리그인지 함께 적는다
function rankLabel(teamCode: string, rank: number): string {
  const conference = conferenceOf(teamCode);
  return conference ? `${CONFERENCE_LABELS[conference]} ${rank}위` : `${rank}위`;
}

// 일반 영입 / 핵심 선수 특별 영입 / 첫 시즌 1군 보장. 특별 영입은 대우가 크다는 뜻이지 출전을 보장하지는 않는다
function kindLabel(offer: TransferOffer): string {
  if (offer.trade) return "잔여 계약 인수";
  if (offer.callUp) return "첫 시즌 1군";
  return offer.star ? "핵심 선수 특별 영입" : "일반 영입";
}

// 지금 연봉 대비 증감 (100만 원 단위)
function salaryChange(offer: TransferOffer, current: number): string {
  const diff = offer.salary - current;
  if (diff === 0) return "지금 연봉과 같음";
  return `지금보다 ${diff > 0 ? "+" : "−"}${formatSalary(Math.abs(diff))}`;
}

type Props = {
  game: GameState;
  onAct: (action: Action) => void;
  onOpenSummary: () => void;
};

// 시즌 결산 뒤에 뜨는 이적 제안 팝업. 어느 쪽도 부추기지 않도록 입단과 잔류를 같은 강도의 버튼으로 둔다
export function TransferOffers({ game, onAct, onOpenSummary }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const answered = useRef(false);
  const offers = game.transferOffers;
  const trade = offers.some((offer) => offer.trade);
  const renewal = renewalOffer(game);
  const current = currentContract(game).salary;
  const league = leagueOf(game.teamCode);
  const returning = league !== "KBO" && offers.every((offer) => leagueOf(offer.teamCode) === "KBO");
  const higherLeague = !returning && offers.some((offer) => leagueOf(offer.teamCode) !== league);
  // 첫 시즌 1군 보장 제안: 같은 리그 구단이면 퓨처스 활약 덕분이고, 대만 구단이면 주전 기회다
  const callUp = offers.some((offer) => offer.callUp && leagueOf(offer.teamCode) === league);
  const taiwanStart = offers.some((offer) => offer.callUp && leagueOf(offer.teamCode) === "CPBL" && league !== "CPBL");

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  // 답해야 다음 시즌으로 갈 수 있어서 Esc로 닫지 못하게 한다.
  // Esc를 빠르게 두 번 누르면 브라우저가 막을 수 없이 닫으므로 다시 연다
  function keepOpen(cancel: SyntheticEvent) {
    cancel.preventDefault();
  }

  function choose(offer: number | null) {
    if (answered.current) return;
    answered.current = true;
    onAct({ type: "transfer_decision", offer });
  }

  return (
    <dialog
      ref={dialog}
      className={modal.dialog}
      onCancel={keepOpen}
      onClose={() => dialog.current?.showModal()}
      aria-labelledby="transfer-title"
    >
      <h2 id="transfer-title" className={modal.title}>
        {trade ? "트레이드 협의" : returning ? "FA 국내 복귀 제안" : "FA·재계약 제안"}
      </h2>
      <p>
        {trade
          ? "트레이드 요청에 같은 리그의 구단이 응답했어요. 선택하면 남은 계약 기간과 연봉을 그대로 유지하고 다음 시즌부터 합류해요."
          : returning
          ? "국내 구단이 돌아오라고 제안했어요. 고르지 않으면 지금 구단에 남아요."
          : callUp
            ? "퓨처스에서의 활약을 보고 다른 구단이 1군 자리를 약속했어요. 입단하면 다음 시즌을 1군에서 시작해요."
            : taiwanStart
            ? "대만 구단이 주전 기회를 제안했어요. 입단하면 첫 시즌을 1군에서 시작해요. 고르지 않으면 지금 구단에 남아요."
            : higherLeague
            ? "구단들이 입단을 제안했어요. 리그 수준이 높을수록 상대가 강하고 연봉이 커요."
            : "다른 구단이 입단을 제안했어요. 고르지 않으면 지금 구단에 남아요."}
      </p>
      <p className={modal.note}>
        내 OVR <strong>{game.ovr}</strong> · 지금 연봉 {formatSalary(current)} · 구단마다 팀 평균 OVR을 함께 보여 줘요
      </p>
      <ul className={modal.offers}>
        {renewal && (
          <li>
            <div>
              <span className={modal.offerName}><TeamName code={game.teamCode} /> <span className={modal.offerKind}>재계약</span></span>
              <small>{LEAGUE_LABELS[league]} · {renewal.years}년 · 연봉 {formatSalary(renewal.salary)} ({salaryChange(renewal, current)})</small>
              <small>이번 계약이 끝나면 다음 시즌부터 적용돼요.</small>
            </div>
            <button type="button" onClick={() => choose(null)}>재계약</button>
          </li>
        )}
        {offers.map((offer, index) => (
          <li key={offer.teamCode}>
            <div>
              <span className={modal.offerName}>
                <TeamName code={offer.teamCode} />
                <span className={offer.star || offer.callUp ? modal.callUp : modal.offerKind}>{kindLabel(offer)}</span>
              </span>
              <small>
                {LEAGUE_LABELS[leagueOf(offer.teamCode)]} · {offer.years}년 · 연봉 {formatSalary(offer.salary)} ({salaryChange(offer, current)})
              </small>
              <small>
                팀 평균 OVR {teamOvr(offer.teamCode)}
                {offer.rank && <> · 지난 시즌 {rankLabel(offer.teamCode, offer.rank)}</>}
              </small>
              <small className={modal.offerReason}>{offerReason(game, offer)}</small>
            </div>
            <button type="button" onClick={() => choose(index)}>
              {offer.trade ? "트레이드 수락" : "입단"}
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.actions}>
        {!renewal && <button type="button" onClick={() => choose(null)}>지금 구단에 남는다</button>}
        <button type="button" onClick={onOpenSummary}>
          시즌 결산 보기
        </button>
      </div>
    </dialog>
  );
}
