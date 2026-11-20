// node frontend/tools/measure-refinement-030.cjs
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

const summary={};
function run(baseline){
 const load=loader(root,baseline),e=load('engine'),stats=load('lib/stats'),{DEFAULT_GEAR,DEFAULT_LOOK}=load('content/appearance');
 const result={};
 for(const role of ['batter','starter','reliever'])for(const level of [0,1,2,3,4,5]){
  const rows=[];
  for(let seed=1;seed<=32;seed++){
   const batter=role==='batter',input={name:'성장측정',playerType:batter?'batter':'pitcher',position:batter?'SS':role==='starter'?'SP':'RP',archetype:batter?'contact':'fastball',throws:'right',bats:'right',school:'duksu_hs',look:DEFAULT_LOOK,gear:DEFAULT_GEAR};
   let g=e.createGame('030-growth-'+seed,input);g.age=22;g.potentialLevel=level;g.player.potentialCap=99;g.ovr=70;g.level='first_team';g.military.status='legacy';
   for(const key of Object.keys(g.player.attributes))g.player.attributes[key]=70;
   g=e.step(g,{type:"choose_goal",goal:batter?"hits_200":role==="starter"?"so_230":"so_75_rp"});
   const start=g.ovr;
   for(let i=0;i<100&&g.phase!=='wrap_up';i++)g=e.step(g,e.suggestAction(g));
   const r=g.history.at(-1);rows.push({ovr:g.ovr-start,war:batter?stats.batterWar(stats.regularBatting(r),'SS'):stats.pitcherWar(stats.regularPitching(r),input.position),salary:r.salary,awards:r.awards.length,offered:g.transferOffers.length>0?1:0,goals:r.goalPaid?1:0});
  }
  const mean=key=>Number((rows.reduce((n,r)=>n+r[key],0)/rows.length).toFixed(3));
  result[role+'_'+level]={ovrGain:mean('ovr'),war:mean('war'),salary:mean('salary'),awards:mean('awards'),offered:mean('offered'),goals:mean('goals')};
 }
 return result;
}
summary.before=run(true);summary.after=run(false);
const report={date:'2026-11-15',method:'32 seeds per role/upgrade level; fixed attributes70 age22 cap99, all hub trainings, no purchases, role challenge goal, first event option, automatic national choices. Baseline disables only the new training level multiplier, all other 0.30 rules identical.',...summary};
fs.writeFileSync(path.join(root,'docs/refinement-030-measurement.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(Object.fromEntries(Object.entries(summary.after).filter(([key])=>key.endsWith('_0')||key.endsWith('_5')).map(([key,value])=>[key,{before:summary.before[key],after:value}]))));
// No national medal or match outcomes depend on display playback.
const load=loader(root),e=load('engine'),{DEFAULT_GEAR,DEFAULT_LOOK}=load('content/appearance');
const national={};
for(const role of ['batter','starter','reliever']){
 const counts={gold:0,silver:0,bronze:0,none:0};let games=0;
 for(let seed=1;seed<=32;seed++){
  const batter=role==='batter',input={name:'대표팀측정',playerType:batter?'batter':'pitcher',position:batter?'SS':role==='starter'?'SP':'RP',archetype:batter?'contact':'fastball',throws:'right',bats:'right',school:'duksu_hs',look:DEFAULT_LOOK,gear:DEFAULT_GEAR};
  let g=e.createGame('030-national-'+seed,input);g.year=2028;g.ovr=85;g.level='first_team';for(const key of Object.keys(g.player.attributes))g.player.attributes[key]=85;
  while(g.phase!=='allstar')g=e.step(g,g.pendingEvent?{type:'event_choice',option:0}:{type:'advance'});
  g.injury=null;if(g.season.national?.status==='injured')g.season.national.status='pending';
  if(g.season.national?.status!=='pending')throw Error('not selected');
  g=e.step(g,{type:'national_decision',participate:true});counts[g.season.national.medal]++;games+=g.season.national.games.length;
 }
 national[role]={...counts,games};
}
report.national=national;fs.writeFileSync(path.join(root,'docs/refinement-030-measurement.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(national));
