// node frontend/tools/measure-national-032.cjs
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const root = path.resolve(__dirname, '..'), cache = new Map();
function load(rel) {
  const name = path.resolve(root, 'src', rel), file = fs.existsSync(name + '.ts') ? name + '.ts' : fs.existsSync(name + '/index.ts') ? name + '/index.ts' : name;
  if (cache.has(file)) return cache.get(file).exports;
  const loadedModule = { exports: {} }; cache.set(file, loadedModule);
  if (file.endsWith('.json')) return loadedModule.exports = JSON.parse(fs.readFileSync(file, 'utf8'));
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  new Function('require', 'module', 'exports', js)(name => load(name.startsWith('@/') ? name.slice(2) : path.relative(path.join(root, 'src'), path.resolve(path.dirname(file), name))), loadedModule, loadedModule.exports);
  return loadedModule.exports;
}
const { createGame, step } = load('engine'), { DEFAULT_LOOK, DEFAULT_GEAR } = load('content/appearance');
const { emptyBattingLine, emptyPitchingLine } = load('engine/model/lines'), { selectNational } = load('engine/season/military'), { MILITARY } = load('content/tuning');
const invariant = game => JSON.stringify([game.rngState, game.season.batting, game.season.pitching, game.money, game.contracts, game.season.goal, game.history]);
const samples = {};
for (const role of ['batter', 'SP', 'RP']) for (const age of [20, 21]) for (const level of ['first_team', 'futures']) for (const rating of [50, 85]) {
  const result = { beforeSelected: 0, afterSelected: 0, afterExempt: 0, regularAndEconomyUnchanged: 0 };
  for (let seed = 0; seed < 64; seed++) {
    const common = { name: '유망주측정', throws: 'right', bats: 'right', school: 'duksu_hs', look: DEFAULT_LOOK, gear: DEFAULT_GEAR };
    const game = createGame(`032-prospect-${seed}`, role === 'batter' ? { ...common, playerType: 'batter', position: 'SS', archetype: 'contact' } : { ...common, playerType: 'pitcher', position: role, archetype: 'fastball' });
    game.age = age; game.year = 2028; game.phase = 'allstar'; game.level = level; game.ovr = rating;
    for (const key of Object.keys(game.player.attributes)) game.player.attributes[key] = rating;
    if (role === 'batter') game.season.batting = { first_half: { ...emptyBattingLine(), games: 60 } };
    else game.season.pitching = { first_half: { ...emptyPitchingLine(), games: 20 } };
    const before = invariant(game); selectNational(game);
    const oldSelected = level === 'first_team' && game.season.national.score >= MILITARY.nationalMinScore;
    if (oldSelected) result.beforeSelected++;
    let played = game;
    if (game.season.national.status === 'pending') {
      result.afterSelected++;
      played = step(game, { type: 'national_decision', participate: true });
      if (played.military.status === 'exempt') result.afterExempt++;
    }
    if (invariant(played) === before) result.regularAndEconomyUnchanged++;
  }
  samples[`${role}_${age}_${level}_${rating}`] = result;
}
const report = { date: '2026-11-15', samplesPerGroup: 64, method: '2028 Olympic fixed-rating players, age20/21, first/futures, batter/SP/RP, rating50/85. Compare previous first-team/score selection with the new youth pathway. Existing Olympic hashes are also checked by nationalBalance.test.ts.', samples };
fs.writeFileSync(path.join(root, 'docs/national-032-measurement.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`Measured ${Object.keys(samples).length * 64} candidates; report: frontend/docs/national-032-measurement.json`);
