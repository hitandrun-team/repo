import { describe, expect, it } from 'vitest';
import { createGame, step, canRaisePotential, canChoosePath, renewalOffer, type GameState } from '@/engine';
import { epilogue } from '@/lib/epilogue';
import { careerCardData } from '@/lib/careerCard';
import { offerTransfers, decideTransfer } from '@/engine/season/transfer';
import { createRng } from '@/engine/rng/rng';
import { AGING, LUXURY_MORALE } from '@/content/tuning';
import { findItem } from '@/content/items';
import { BATTER, playToWrapUp } from './engine/helpers';

describe('이번 회의 규칙',()=> {
 it('같은 시즌 자금 기회를 썼어도 쿠폰은 실패 뒤 연속 시도하고 자금 기회는 늘지 않는다',()=> {
  let s=createGame('coupon-repeat',BATTER); s.coupons=30; s.player.potentialCap=70; s.potentialTries=[s.seasonNo];
  expect(canRaisePotential(s,'money')).toContain('이번 시즌');
  for(let i=0;i<3;i++) { expect(canRaisePotential(s,'coupon')).toBeNull(); s=step(s,{type:'raise_potential',method:'coupon'}); }
  expect(s.coupons).toBe(27); expect(s.potentialLog).toHaveLength(3); expect(s.potentialTries).toHaveLength(1);
 });
 it('황혼기 경계부터 자금과 쿠폰 모두 막고 비용을 쓰지 않는다',()=> {
  const s=createGame('aging-upgrade',BATTER); s.coupons=3; s.money=100000; s.age=AGING.declineFrom;
  for(const method of ['money','coupon'] as const) {expect(canRaisePotential(s,method)).toContain('황혼기');expect(()=>step(s,{type:'raise_potential',method})).toThrow('황혼기');}
  expect(canRaisePotential({...s,age:AGING.declineFrom-1},'coupon')).toBeNull(); expect(s.coupons).toBe(3);
 });
 it('진로와 서사는 37~40세 은퇴자에게만 열리고 기존 이른 은퇴 카드에도 표시하지 않는다',()=> {
  const retired={...playToWrapUp(createGame('path-age',BATTER)),careerStatus:'retired',retireReason:'voluntary'} as GameState;
  for(const age of [36,37,40,41]) {const s={...retired,age};expect(canChoosePath(s)).toBe(age>=37&&age<=40); if(age===36||age===41) {expect(epilogue({...s,postCareer:'coach'})).toBeNull();expect(careerCardData({...s,postCareer:'coach'})?.after).toBeNull();}}
 });
 it('40세 결산은 은퇴 거절과 다음 시즌 시작을 막는다',()=> {
  const s=playToWrapUp({...createGame('age40',BATTER),age:40,military:{status:'completed',applications:[]}});
  expect(s.pendingDecision).toBe('retirement');expect(s.transferOffers).toEqual([]);
  expect(()=>step(s,{type:'retirement_decision',retire:false})).toThrow('40세');
  expect(step(s,{type:'retirement_decision',retire:true})).toMatchObject({age:40,careerStatus:'retired',retireReason:'forced_age'});
  const legacy={...s,pendingDecision:null};expect(step(legacy,{type:'advance'}).careerStatus).toBe('retired');
 });
 it('계약 만료에는 외부 제안이 없어도 재계약을 고르고 다음 시즌 계약으로 남긴다',()=> {
  const s=playToWrapUp(createGame('renew',BATTER)); s.pendingDecision=null; s.transferOffers=[];
  const current=s.contracts.at(-1)!; current.endSeason=s.seasonNo;
  const offer=renewalOffer(s)!; expect(offer.teamCode).toBe(s.teamCode);
  offerTransfers(s,createRng(1));expect(s.pendingDecision).toBe('transfer');
  decideTransfer(s,null);expect(s.contracts.at(-1)).toMatchObject({type:'re_sign',salary:offer.salary,startSeason:s.seasonNo+1,endSeason:s.seasonNo+1});
  const count=s.contracts.length;const next=step(s,{type:'advance'});expect(next.contracts).toHaveLength(count);expect(next.teamCode).toBe(s.teamCode);
  expect(renewalOffer({...s,careerStatus:'retired'})).toBeNull();
 });
 it('고가 사치품은 가격 순서대로 사기 상승 차이가 있고 100 상한을 초과하지 않는 수준이다',()=> {
  expect(findItem('sports_car')?.effect.season?.morale).toBe(LUXURY_MORALE.sportsCar);
  expect(findItem('yacht')?.effect.season?.morale).toBe(32);expect(findItem('private_villa')?.effect.season?.morale).toBe(40);
 });
});
