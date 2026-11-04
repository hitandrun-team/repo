// 라이트·다크 테마. 기본은 라이트이고, 사용자가 고른 값만 브라우저에 기억한다.

export type Theme = "light" | "dark";

const THEME_KEY = "hitandrun-theme";
const listeners = new Set<() => void>();

// 화면이 그려지기 전에 실행되는 스크립트. 다크로 쓰는 사람의 화면이 하얗게 번쩍이지 않게 한다.
// 나중에 CSP(보안 헤더)를 켜면 이 스크립트를 허용 목록에 넣어야 한다.
export const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.setAttribute("data-theme","dark")}catch(e){}})()`;

export function readTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // 기억하지 못해도 지금 화면에는 적용된다
  }
  listeners.forEach((listener) => listener());
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
