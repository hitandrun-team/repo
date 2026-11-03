// 지금 할 수 없는 행동을 요청했을 때 엔진이 던지는 에러. 메시지는 화면에 그대로 보여 줄 수 있게 쓴다.
export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineError";
  }
}
