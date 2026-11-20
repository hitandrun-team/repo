// node tools/measure-season-027.cjs /path/to/baseline/frontend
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
function measure(base){
 const load=loader(base),engine=load('engine'),{DEFAULT_LOOK,DEFAULT_GEAR}=load('content/appearance'),{USA_TEAMS}=load('content/teams'),{createRng}=load('engine/rng/rng'),sim=load('engine/season/seasonSimulator'),stats=load('lib/stats'),result={};
 let remainingContractOffers=0,remainingContracts=0,trades=0;
 for(const role of ['batter','starter','reliever'])for(const rating of [80,90]){
  const records=[];let offered=0,allstar=0;
  for(let seed=1;seed<=24;seed++){
   const batter=role==='batter',input={name:'측정선수',playerType:batter?'batter':'pitcher',position:batter?'SS':role==='starter'?'SP':'RP',archetype:batter?'contact':'fastball',throws:'right',bats:'right',school:'duksu_hs',look:DEFAULT_LOOK,gear:DEFAULT_GEAR};
   let game=engine.createGame('027-balance-'+seed,input),rng=createRng(seed+500);
   game.teamCode=USA_TEAMS[0].code;game.level='first_team';game.ovr=rating;game.player.potentialCap=99;
   for(const key of Object.keys(game.player.attributes))game.player.attributes[key]=rating;
   game.season=sim.newSeasonProgress(rng,'MLB');game.rngState=rng.state;
   game.contracts=[{type:'fa',teamCode:game.teamCode,startSeason:1,endSeason:1,salary:sim.salaryFor(rating,'first_team','MLB')}];
   game=engine.step(game,{type:'choose_goal',goal:batter?'hits_200':role==='starter'?'so_230':'so_75_rp'});
   for(let safety=0;safety<100&&game.phase!=='wrap_up';safety++)game=engine.step(game,game.pendingEvent?{type:'event_choice',option:0}:{type:'advance'});
   if(game.phase!=='wrap_up')throw Error('season unfinished');
   records.push(game.history.at(-1));if(game.transferOffers.length)offered++;if(game.season.allStar&&game.season.allStar.selection!=='none')allstar++;
   const locked=structuredClone(game);locked.pendingDecision=null;locked.transferOffers=[];locked.contracts.at(-1).endSeason=locked.seasonNo+2;
   load('engine/season/transfer').offerTransfers(locked,createRng(seed+10000));
   remainingContracts++;if(locked.transferOffers.length)remainingContractOffers++;
   if(engine.canRequestTrade){locked.rngState=seed+20000;const requested=engine.step(locked,{type:'request_trade'});if(requested.transferOffers.length)trades++;}
  }
  const mean=fn=>Number((records.reduce((n,r)=>n+fn(r),0)/records.length).toFixed(3)),batting=role==='batter';
  result[role+'_'+rating]={seasons:24,awards:mean(r=>r.awards.length),mvp:records.filter(r=>r.awards.includes(batting?'mvp_batter':'mvp_pitcher')).length,cyYoung:records.filter(r=>r.awards.includes('cy_young')).length,hankAaron:records.filter(r=>r.awards.includes('hank_aaron')).length,relieverOfYear:records.filter(r=>r.awards.includes('reliever_of_year')).length,war:mean(r=>batting?stats.batterWar(stats.regularBatting(r),'SS'):stats.pitcherWar(stats.regularPitching(r),role==='starter'?'SP':'RP')),salary:mean(r=>r.salary),goalAchieved:records.filter(r=>r.goalPaid).length,offered,allstar};
 }
 const {simulateBattingGame}=load('engine/match/batting'),defense={};
 for(const value of [40,70,99]){
  let chances=0,errors=0,greatPlays=0,hits=0;
  for(let seed=1;seed<=32;seed++)for(let game=0;game<144;game++){
   const attrs={contact:70,power:70,defense:value,speed:70,plate_discipline:70,durability:70};
   const line=simulateBattingGame(createRng(seed*1000+game),attrs,70,'SS').line;
   chances+=line.chances;errors+=line.errors;greatPlays+=line.greatPlays;hits+=line.hits;
  }
  defense[value]={errorsPerSeason:errors/32,greatPlaysPerSeason:greatPlays/32,fieldingPct:Number(((chances-errors)/chances).toFixed(4)),hitsPerSeason:hits/32};
 }
 const futures={};
 for(const role of ['batter','starter','reliever']){
  const sample=[];let offers=0;
  for(let seed=1;seed<=32;seed++){
   const batter=role==='batter',input={name:'퓨처스측정',playerType:batter?'batter':'pitcher',position:batter?'SS':role==='starter'?'SP':'RP',archetype:batter?'contact':'fastball',throws:'right',bats:'right',school:'duksu_hs',look:DEFAULT_LOOK,gear:DEFAULT_GEAR};
   let game=engine.createGame('027-futures-'+seed,input);game.level='futures';game.ovr=55;game.player.potentialCap=99;
   for(const key of Object.keys(game.player.attributes))game.player.attributes[key]=55;
   game=engine.step(game,{type:'choose_goal',goal:batter?'hits_200':role==='starter'?'so_230':'so_75_rp'});
   for(let safety=0;safety<100&&game.phase!=='wrap_up';safety++)game=engine.step(game,game.pendingEvent?{type:'event_choice',option:0}:{type:'advance'});
   if(game.phase!=='wrap_up')throw Error('unfinished futures');
   sample.push(game.history.at(-1));if(game.transferOffers.length)offers++;
  }
  const mean=fn=>Number((sample.reduce((n,r)=>n+fn(r),0)/sample.length).toFixed(3));
  futures[role]={seasons:32,war:mean(r=>role==='batter'?stats.batterWar(stats.regularBatting(r),'SS'):stats.pitcherWar(stats.regularPitching(r),role==='starter'?'SP':'RP')),awards:mean(r=>r.awards.length),salary:mean(r=>r.salary),goalAchieved:sample.filter(r=>r.goalPaid).length,offered:offers};
 }
 return {version:engine.ENGINE_VERSION,mlb:result,defense,remainingContracts,remainingContractOffers,trades,futures};
}
const report={date:'2026-11-14',method:'MLB 24 fixed seeds × 80/90 × batter/SP/RP, no training, all-star participation declined; defense 32 seeds × 144 games, all other attributes and league OVR 70; KBO futures 32 seeds per role, fixed 55, no training',before:measure(path.resolve(process.argv[2])),after:measure(root)};
fs.writeFileSync(path.join(root,'docs/season-027-measurement.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
