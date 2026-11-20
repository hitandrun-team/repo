// node frontend/tools/measure-military-029.cjs
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
function loader(base){
 const cache=new Map();
 function load(rel){
  const name=path.resolve(base,'src',rel),file=fs.existsSync(name+'.ts')?name+'.ts':fs.existsSync(name+'/index.ts')?name+'/index.ts':name;
  if(cache.has(file))return cache.get(file).exports;
  const loadedModule={exports:{}};cache.set(file,loadedModule);
  if(file.endsWith('.json'))return loadedModule.exports=JSON.parse(fs.readFileSync(file,'utf8'));
  const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  new Function('require','module','exports',js)(name=>load(name.startsWith('@/')?name.slice(2):path.relative(path.join(base,'src'),path.resolve(path.dirname(file),name))),loadedModule,loadedModule.exports);
  return loadedModule.exports;
 }
 return load;
}

const load=loader(root), engine=load('engine'), military=load('engine/season/military'), stats=load('lib/stats');
const {DEFAULT_LOOK,DEFAULT_GEAR}=load('content/appearance');
const summary={};
function wrap(g){for(let i=0;i<100&&g.phase!=='wrap_up';i++)g=engine.step(g,g.pendingEvent?{type:'event_choice',option:0}:{type:'advance'});return g;}
function next(g){if(g.pendingDecision==='transfer')g=engine.step(g,{type:'transfer_decision',offer:null});return engine.step(g,{type:'advance'});}
for(const role of ['batter','starter','reliever'])for(const rating of [55,85]) {
 let accepted=0, probability=0;const paths={normal:[],active:[]};
 for(let seed=1;seed<=32;seed++){
  const batter=role==='batter',input={name:'병역측정',playerType:batter?'batter':'pitcher',position:batter?'SS':role==='starter'?'SP':'RP',archetype:batter?'contact':'fastball',throws:'right',bats:'right',school:'duksu_hs',look:DEFAULT_LOOK,gear:DEFAULT_GEAR};
  let g=engine.createGame('029-military-'+seed,input);g.ovr=rating;g.level='first_team';g.age=27;
  for(const key of Object.keys(g.player.attributes))g.player.attributes[key]=rating;
  g=wrap(g);g.military.decisionSeason=g.seasonNo;g=next(g);probability+=military.sangmuChance(g);
  const applied=engine.step(g,{type:'apply_sangmu'});if(applied.military.status==='sangmu'||applied.military.planned==='sangmu')accepted++;
  for(const path of ['normal','active']){
   let run=structuredClone(g);if(path==='normal')run.military.status='legacy';
   const start=run.history.length;
   run=wrap(run);run=next(run);run=wrap(run);run=next(run);
   const records=run.history.slice(start);
   paths[path].push({war:records.reduce((n,r)=>n+(batter?stats.batterWar(stats.regularBatting(r),'SS'):stats.pitcherWar(stats.regularPitching(r),input.position)),0),salary:records.reduce((n,r)=>n+r.salary,0),awards:records.reduce((n,r)=>n+r.awards.length,0),ovr:run.ovr,completed:run.military.status==='completed'});
  }
 }
 const mean=(rows,key)=>Number((rows.reduce((n,r)=>n+r[key],0)/rows.length).toFixed(3));
 summary[role+'_'+rating]={meanAcceptanceChance:Number((probability/32).toFixed(3)),accepted,paths:Object.fromEntries(Object.entries(paths).map(([key,rows])=>[key,{war:mean(rows,'war'),salary:mean(rows,'salary'),awards:mean(rows,'awards'),ovr:mean(rows,'ovr'),completed:rows.filter(r=>r.completed).length}]))};
}
const report={date:'2026-11-15',method:'32 fixed seeds per role and rating; KBO first-team fixed attributes 55/85 at age27, no training, first event choice, allstar/national declined. Sangmu acceptance uses prior season. Compare age28/29 normal careers vs mandatory active service.',summary};
fs.writeFileSync(path.join(root,'docs/military-029-measurement.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
