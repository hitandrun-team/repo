// 로그인 시작을 한곳에 모은다. 머리글 버튼, 설정 화면, 로그인 권유 팝업이 함께 쓴다

import { googleClientId, startGoogleLogin } from "@/storage/auth";
import { serverClient } from "@/storage/remote";
import { clearPendingUpload, markPendingUpload } from "@/store/pendingUpload";

// 서버 주소와 구글 클라이언트 ID가 모두 있어야 로그인할 수 있다. 둘 다 빌드할 때 박히는 값이다
export function loginAvailable(): boolean {
  return serverClient() !== null && googleClientId() !== null;
}

// 구글 로그인 화면으로 보낸다. 돌아오면 returnTo 화면으로 가고, 지금 커리어가 있으면 계정에 올린다.
// 시작하지 못하면 화면에 보여 줄 문구를 돌려준다
export function beginGoogleLogin(returnTo: string): string | null {
  const clientId = googleClientId();
  if (!clientId) return "구글 클라이언트 ID(NEXT_PUBLIC_GOOGLE_CLIENT_ID)가 없어서 로그인할 수 없어요.";
  try {
    markPendingUpload();
    window.location.assign(startGoogleLogin(clientId, window.sessionStorage, window.location.origin, returnTo));
    return null;
  } catch {
    clearPendingUpload();
    return "이 브라우저에서는 로그인을 시작할 수 없어요. 시크릿 모드라면 일반 창에서 해 주세요.";
  }
}
