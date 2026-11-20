// node frontend/tools/measure-japan-028.cjs /path/to/0.27.0/frontend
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
function measure(base) {
 const load=loader(base),engine=load('engine'),{DEFAULT_LOOK,DEFAULT_GEAR}=load('content/appearance'),{createRng}=load('engine/rng/rng'),sim=load('engine/season/seasonSimulator'),stats=load('lib/stats');
 const samples={},summary={};
 for(const level of ['first_team','futures'])for(const role of ['batter','starter','reliever']) {
  const key=level+'_'+role,rating=level==='first_team'?90:55,records=[];let offered=0;
  for(let seed=1;seed<=32;seed++){
   const batter=role==='batter',input={name:'일본측정',playerType:batter?'batter':'pitcher',position:batter?'SS':role==='starter'?'SP':'RP',archetype:batter?'contact':'fastball',throws:'right',bats:'right',school:'duksu_hs',look:DEFAULT_LOOK,gear:DEFAULT_GEAR};
   let game=engine.createGame('028-japan-'+seed,input),rng=createRng(seed+1000);
   game.teamCode=seed%2?'tokyo_giants':'fukuoka_hawks';game.level=level;game.ovr=rating;game.player.potentialCap=99;
   for(const attr of Object.keys(game.player.attributes))game.player.attributes[attr]=rating;
   game.season=sim.newSeasonProgress(rng,'NPB',level);game.rngState=rng.state;
   game.contracts=[{type:'fa',teamCode:game.teamCode,startSeason:1,endSeason:1,salary:sim.salaryFor(rating,level,'NPB')}];
   game=engine.step(game,{type:'choose_goal',goal:batter?'hits_200':role==='starter'?'so_230':'so_75_rp'});
   for(let safety=0;safety<100&&game.phase!=='wrap_up';safety++)game=engine.step(game,game.pendingEvent?{type:'event_choice',option:0}:{type:'advance'});
   if(game.phase!=='wrap_up')throw Error('unfinished');
   records.push(game.history.at(-1));if(game.transferOffers.length)offered++;
  }
  const mean=fn=>Number((records.reduce((n,r)=>n+fn(r),0)/records.length).toFixed(3));
  const war=r=>role==='batter'?stats.batterWar(stats.regularBatting(r),'SS'):stats.pitcherWar(stats.regularPitching(r),role==='starter'?'SP':'RP');
  summary[key]={seasons:records.length,war:mean(war),warMin:Number(Math.min(...records.map(war)).toFixed(3)),warMax:Number(Math.max(...records.map(war)).toFixed(3)),awards:mean(r=>r.awards.length),postseason:records.filter(r=>r.postseason).length,champions:records.filter(r=>r.champion).length,salary:mean(r=>r.salary),goalAchieved:records.filter(r=>r.goalPaid).length,offered};
  samples[key]=records.map(r=>role==='batter'?stats.regularBatting(r):stats.regularPitching(r));
 }
 return {version:engine.ENGINE_VERSION,summary,samples};
}
const before=measure(path.resolve(process.argv[2])),after=measure(root);
const regularIdentical=Object.fromEntries(Object.keys(before.samples).map(key=>[key,before.samples[key].filter((line,index)=>JSON.stringify(line)===JSON.stringify(after.samples[key][index])).length]));
function schoolOrigins(){
 const load=loader(root),engine=load('engine'),{DEFAULT_LOOK,DEFAULT_GEAR}=load('content/appearance'),result={};
 for(const [country,school] of [['KR','duksu_hs'],['JP','jp_sendai_ikuei_hs']])for(const role of ['batter','starter','reliever']){
  const rows=[];let firstTeam=0;
  for(let seed=1;seed<=32;seed++){
   const batter=role==='batter',input={name:'학교측정',playerType:batter?'batter':'pitcher',position:batter?'SS':role==='starter'?'SP':'RP',archetype:batter?'contact':'fastball',throws:'right',bats:'right',school,look:DEFAULT_LOOK,gear:DEFAULT_GEAR};
   let game=engine.createCareer('028-school-'+seed,input);
   for(let i=0;i<100&&game.phase!=='wrap_up';i++)game=engine.step(game,engine.suggestAction(game));
   rows.push({ovr:game.ovr,pick:game.highSchool.draft.overall,bonus:game.highSchool.draft.bonus});
   const pro=engine.step(game,{type:'advance'});if(pro.level==='first_team')firstTeam++;
  }
  const mean=key=>Number((rows.reduce((n,r)=>n+r[key],0)/rows.length).toFixed(3));
  result[country+'_'+role]={careers:32,ovr:mean('ovr'),overallPick:mean('pick'),pickMin:Math.min(...rows.map(r=>r.pick)),pickMax:Math.max(...rows.map(r=>r.pick)),bonus:mean('bonus'),firstTeam};
 }
 return result;
}
const report={date:'2026-11-15',method:'NPB, fixed attributes 90 first team / 55 farm, 32 seeds per role, no training, first event option, all-star declined; contracts expire in season 1',before:{version:before.version,...before.summary},after:{version:after.version,...after.summary},regularIdentical,schoolOrigins:schoolOrigins()};
fs.writeFileSync(path.join(root,'docs/japan-028-measurement.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
