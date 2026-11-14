import { canBuyItem, canChooseGoal, isHighSchool, shopStock, type GameState } from "@/engine";

// 남은 준비를 진행 전에 한 번에 안내하고, 이미 확인한 상점으로는 다시 붙잡지 않는다.
export function preparationReminders(game: GameState, shopVisited: boolean) {
  const hub = game.phase === "preseason" || game.phase === "allstar";
  return {
    unused: hub ? game.trainingsLeft + game.specialTrainingsLeft : 0,
    missingGoal: canChooseGoal(game),
    remindShop: hub && !isHighSchool(game) && !shopVisited && shopStock(game).some((item) => canBuyItem(game, item) === null),
  };
}
