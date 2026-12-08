// 광고 제거(유료) 상태를 묻는 유일한 창구(seam).
// 결제가 아직 없어서 모든 유저가 광고 제거 전 상태다. 정식 결제(IAP)를 붙이는 날에는
// 이 함수만 서버 조회(User 엔티틀먼트)로 바꾸면 되고, useAdRemoved()를 쓰는
// UI(선수 탭 OVR 박스 등)는 한 줄도 바뀌지 않는다. (CLAUDE.md "광고 제거 엔티틀먼트" 참고)
// 예전 디버그 토글이 브라우저에 남긴 "hitandrun-ad-removed-v1" 값은 더 이상 읽지 않는다.

export function useAdRemoved(): boolean {
  return false;
}
