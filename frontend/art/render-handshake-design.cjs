// 실제 공용 선수 그림을 pixel-art-mcp 편집 문서(무대/선수/감독)로 옮겨 포즈를 검토한다.
// node frontend/art/render-handshake-design.cjs /path/to/pixel-art-mcp /path/to/pixelfx
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),cache=new Map();
function load(rel){const name=path.resolve(root,'src',rel),file=fs.existsSync(name+'.ts')?name+'.ts':fs.existsSync(name+'/index.ts')?name+'/index.ts':name;if(cache.has(file))return cache.get(file).exports;const loadedModule={exports:{}};cache.set(file,loadedModule);if(file.endsWith('.json'))return loadedModule.exports=JSON.parse(fs.readFileSync(file,'utf8'));const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function('require','module','exports',js)(n=>load(n.startsWith('@/')?n.slice(2):path.relative(path.join(root,'src'),path.resolve(path.dirname(file),n))),loadedModule,loadedModule.exports);return loadedModule.exports;}
(async()=>{
 const {pathToFileURL}=require('node:url'),{createRequire}=require('node:module'),{execFileSync}=require('node:child_process');
 const mcpRoot=path.resolve(process.argv[2]),fxRoot=path.resolve(process.argv[3]),local=createRequire(path.join(mcpRoot,'package.json'));
 const {Client}=await import(pathToFileURL(local.resolve('@modelcontextprotocol/sdk/client/index.js')).href),{StdioClientTransport}=await import(pathToFileURL(local.resolve('@modelcontextprotocol/sdk/client/stdio.js')).href);
 const core=await import(pathToFileURL(path.join(fxRoot,'src/core/index.js')).href),{makeEffect}=await import(pathToFileURL(path.join(root,'art/fx/ceremony.mjs')).href),{encodePNG}=await import(pathToFileURL(path.join(fxRoot,'tools/lib/png.mjs')).href);
 const {drawCeremonyActor}=load('lib/character/avatar'),{SIGNING_WALL_MARKS}=load('lib/character/ceremony'),{DEFAULT_LOOK}=load('content/appearance'),times=[0,.55,1,1.25,25/12,37/12],W=160,H=96;
 const teamCode=process.argv[4]??'seoul_twins',sharp=require('sharp'),mark=await sharp(path.join(root,'public/teams',teamCode+'.png')).resize(8,8,{kernel:'nearest'}).ensureAlpha().raw().toBuffer();
 const frames=times.map(time=>{const bg=core.createFrame(W,H);core.createFx(makeEffect(core,'handshake'),{x:0,y:0}).draw(bg,'front');
  for(const {x,y} of SIGNING_WALL_MARKS)for(let py=0;py<8;py++)for(let px=0;px<8;px++){const i=(py*8+px)*4;if(mark[i+3])bg.color[(y+py)*W+x+px]=(mark[i]|mark[i+1]<<8|mark[i+2]<<16|mark[i+3]<<24)>>>0;}
  const walk=Math.round(24*(1-Math.min(1,time/.55)));
  const actor=(look,center,flip)=>{const p=drawCeremonyActor(look,time,true),out=new Uint32Array(W*H);for(let y=0;y<96;y++)for(let x=0;x<96;x++){const color=p.data[y*96+x];const target=flip?center+47-x:center-48+x;if(color&&target>=0&&target<W)out[y*W+target]=color;}return out;};
  return [bg.color,actor({...DEFAULT_LOOK,hair:3,hairColor:2},56-walk,false),actor({...DEFAULT_LOOK,hair:0,hairColor:0},104+walk,true)];});
 const colors=[...new Set(frames.flatMap(layers=>layers.flatMap(layer=>[...layer].filter(Boolean))))];const palette=colors.map(c=>'#'+[c&255,c>>>8&255,c>>>16&255].map(n=>n.toString(16).padStart(2,'0')).join(''));
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()+-=';if(colors.length>alphabet.length)throw Error('Palette too large');const index=new Map(colors.map((c,i)=>[c,alphabet[i]])),legend=Object.fromEntries(colors.map((c,i)=>[alphabet[i],i+1]));
 const client=new Client({name:'hitandrun-handshake-designer',version:'1.0.0'}),transport=new StdioClientTransport({command:process.execPath,args:[path.join(mcpRoot,'dist/index.js'),'--root',root],stderr:'pipe'});let calls=0;
 async function call(name,args){calls++;const r=await client.callTool({name,arguments:args});if(r.isError)throw Error(name+': '+JSON.stringify(r.content));const data=JSON.parse(r.content.find(c=>c.type==='text')?.text??'{}');return {data,content:r.content};}
 const output=path.join(root,'art/handshake');fs.mkdirSync(output,{recursive:true});
 try{await client.connect(transport);const pal=await call('load_palette',{name:'handshake-suit',source:palette}),doc=await call('create_document',{name:'handshake-refined',kind:'sprite',width:W,height:H,paletteId:pal.data.paletteId}),docId=doc.data.docId;
  const layers=[doc.data.layers[0]];await call('rename_layer',{docId,layerId:layers[0],name:'무대'});for(const name of ['선수','감독'])layers.push((await call('add_layer',{docId,name})).data.layerId);
  for(let frame=0;frame<frames.length;frame++){if(frame)await call('add_frame',{docId,durationMs:150});for(let l=0;l<3;l++){const pixels=frames[frame][l],rows=Array.from({length:H},(_,y)=>Array.from(pixels.subarray(y*W,(y+1)*W),c=>c?index.get(c):'.').join(''));await call('draw_grid',{docId,frame,layerId:layers[l],x:0,y:0,rows,legend});}}
  const validated=await call('validate_document',{docId});if(!validated.data.ok)throw Error(JSON.stringify(validated.data.errors));await call('configure_project',{outputDir:'./art/handshake'});await call('export_aseprite',{docId,name:'handshake-refined'});
  const preview=await call('render_preview',{docId,frame:4,scale:4,grid:false});fs.writeFileSync(path.join(output,'handshake-preview.png'),Buffer.from(preview.content.find(c=>c.type==='image').data,'base64'));
  const contact=core.createFrame(W*3,H*2),p=new core.Painter(contact);frames.forEach((layers,i)=>layers.forEach(layer=>layer.forEach((color,k)=>{if(color)p.px(i%3*W+k%W,Math.floor(i/3)*H+Math.floor(k/W),color);})));fs.writeFileSync(path.join(output,'poses.png'),encodePNG(contact.w,contact.h,core.composite(contact,new Uint8ClampedArray(contact.w*contact.h*4),null)));
  fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({tool:'davidkim9/pixel-art-mcp',sourceCommit:execFileSync('git',['-C',mcpRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),teamCode,layers:['무대','선수','감독'],times,paletteColors:colors.length,calls,validation:validated.data},null,2)+'\n');console.log('MCP: layered Aseprite, preview and six key poses exported.');
 }finally{await client.close();}
})();
