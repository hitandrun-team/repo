// 서버 닉네임은 "이름_숫자6자리"다. 뒤 숫자는 중복을 피하려고 붙인 구글 계정 번호 일부라 화면에는 이름만 보인다
export function displayName(nickname: string): string {
  return nickname.replace(/_\d{6}$/, "");
}
