// node frontend/tools/measure-national-031.cjs
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
function loader(base, baseline=false){
 const cache=new Map();
 function load(rel){
  const name=path.resolve(base,'src',rel),file=fs.existsSync(name+'.ts')?name+'.ts':fs.existsSync(name+'/index.ts')?name+'/index.ts':name;
  if(cache.has(file))return cache.get(file).exports;
  const loadedModule={exports:{}};cache.set(file,loadedModule);
  if(file.endsWith('.json'))return loadedModule.exports=JSON.parse(fs.readFileSync(file,'utf8'));
  let source=fs.readFileSync(file,'utf8');if(baseline&&file.endsWith('/progression/training.ts'))source=source.replace(' * (1 + draft.potentialLevel * POTENTIAL_SHOP.trainingPerLevel)','');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  new Function('require','module','exports',js)(name=>load(name.startsWith('@/')?name.slice(2):path.relative(path.join(base,'src'),path.resolve(path.dirname(file),name))),loadedModule,loadedModule.exports);
  return loadedModule.exports;
 }
 return load;
}


const load=loader(root),e=load('engine'),{DEFAULT_LOOK,DEFAULT_GEAR}=load('content/appearance'),lines=load('engine/model/lines'),mil=load('engine/season/military');
const samples={};
for(const role of ['batter','SP','RP'])for(const rating of [70,85]){
 const result={before:{gold:0,silver:0,bronze:0,none:0},after:{gold:0,silver:0,bronze:0,none:0}};let unchanged=0;
 for(let seed=0;seed<256;seed++){
  const batter=role==='batter',common={name:'대표팀측정',throws:'right',bats:'right',school:'duksu_hs',look:DEFAULT_LOOK,gear:DEFAULT_GEAR};
  const input=batter?{...common,playerType:'batter',position:'SS',archetype:'contact'}:{...common,playerType:'pitcher',position:role,archetype:'fastball'};
  const base=e.createGame('031-measure-'+seed,input);base.year=2030;base.phase='allstar';base.level='first_team';base.ovr=rating;
  for(const key of Object.keys(base.player.attributes))base.player.attributes[key]=rating;
  if(batter)base.season.batting={first_half:{...lines.emptyBattingLine(),games:60}};else base.season.pitching={first_half:{...lines.emptyPitchingLine(),games:20}};
  mil.selectNational(base);
  for(const version of ['before','after']){
   const game=structuredClone(base);
   // 이전 아시안게임과 올림픽은 같은 승부 모형이었으므로 보정 전 경로만 비교한다. 연도·시드는 동일하다.
   if(version==='before')game.season.national.competition='olympics';
   const after=e.step(game,{type:'national_decision',participate:true});result[version][after.season.national.medal]++;
   if(after.rngState===base.rngState&&JSON.stringify(after.season.batting)===JSON.stringify(base.season.batting)&&JSON.stringify(after.season.pitching)===JSON.stringify(base.season.pitching)&&after.money===base.money&&JSON.stringify(after.contracts)===JSON.stringify(base.contracts))unchanged++;
  }
 }
 samples[role+'_'+rating]={...result,regularAndEconomyUnchanged:unchanged};
}
const report={date:'2026-11-15',method:'256 identical seeds per role and fixed rating70/85, 2030. Compare original unassisted match path with current Asian Games path; unchanged Olympic exact-match hashes are covered in tests/engine/nationalBalance.test.ts.',samples};
fs.writeFileSync(path.join(root,'docs/national-031-measurement.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
