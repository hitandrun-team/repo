// node art/render-match.mjs /path/to/pixel-art-mcp /path/to/pixelfx
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
const root=resolve(import.meta.dirname,'..'),mcpRoot=resolve(process.argv[2]),fxRoot=resolve(process.argv[3]);
const require=createRequire(join(mcpRoot,'package.json'));
const {Client}=await import(pathToFileURL(require.resolve('@modelcontextprotocol/sdk/client/index.js')).href);
const {StdioClientTransport}=await import(pathToFileURL(require.resolve('@modelcontextprotocol/sdk/client/stdio.js')).href);
const core=await import(pathToFileURL(join(fxRoot,'src/core/index.js')).href);
const {encodePNG}=await import(pathToFileURL(join(fxRoot,'tools/lib/png.mjs')).href);
const source=ts.transpileModule(readFileSync(join(root,'src/lib/character/poses.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {motionFor}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const out=join(root,'public/fx/match');mkdirSync(out,{recursive:true});mkdirSync(join(root,'art/match'),{recursive:true});
const W=256,H=112,palette=['#24394a','#395969','#70949a','#a8c5bc','#dce2c4','#f8edce','#234a40','#3b6c4d','#518153','#729458','#9db16c','#856346','#b18a60','#d0ab78','#567280','#a15f50','#d7a66b','#e8d6ae'];
const pixels=new Uint8Array(W*H);
const dot=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&x<W&&y>=0&&y<H)pixels[y*W+x]=c;};
const rect=(x,y,w,h,c)=>{for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)dot(xx,yy,c);};
const line=(x,y,bx,by,c)=>{const n=Math.max(1,Math.ceil(Math.max(Math.abs(bx-x),Math.abs(by-y))));for(let i=0;i<=n;i++)dot(x+(bx-x)*i/n,y+(by-y)*i/n,c);};
const ellipse=(x,y,rx,ry,c)=>{for(let yy=y-ry;yy<=y+ry;yy++)for(let xx=x-rx;xx<=x+rx;xx++)if(((xx-x)/rx)**2+((yy-y)/ry)**2<=1)dot(xx,yy,c);};
rect(0,0,W,H,4);rect(0,26,W,30,2);
for(let row=0;row<5;row++){const y=29+row*5;rect(0,y,W,3,1);for(let x=row%2*3;x<W;x+=7){rect(x,y,4,2,3);if((x+row*7)%5===0)dot(x+1,y-1,18);}}
rect(0,53,W,8,7);rect(0,53,W,1,5);
for(let x=0;x<W;x+=32){rect(x+5,56,23,2,3);rect(x+7,59,18,1,4);}
rect(0,61,W,51,8);for(let y=62;y<H;y+=10)rect(0,y,W,5,9);
ellipse(130,113,151,42,12);ellipse(133,114,139,37,13);ellipse(203,95,19,5,14);rect(200,93,6,1,6);
line(90,111,255,71,6);line(91,112,2,84,6);line(66,108,81,102,18);line(81,102,90,107,18);
rect(90,107,7,2,6);line(90,109,93,111,6);line(96,109,93,111,6);
for(const x of[16,238]){rect(x,9,2,31,2);rect(x-7,7,16,6,1);for(let dx=-5;dx<8;dx+=4)rect(x+dx,8,2,3,6);}
rect(102,14,53,22,1);rect(105,17,47,15,7);
for(let x=109;x<149;x+=7){rect(x,20,3,1,5);rect(x,25,3,3,(x%2?17:5));}
line(128,7,128,14,2);line(129,7,143,9,16);line(129,10,141,9,16);
const rows=Array.from({length:H},(_,y)=>Array.from(pixels.subarray(y*W,(y+1)*W),v=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[v-1]).join(''));
const client=new Client({name:'hitandrun-match-art',version:'1.0.0'});let calls=0;
async function call(name,args){calls++;const r=await client.callTool({name,arguments:args});const d=JSON.parse(r.content.find(c=>c.type==='text')?.text??'{}');if(r.isError)throw Error(JSON.stringify(d));return d;}
let validation;
try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:[join(mcpRoot,'dist/index.js'),'--root',root],stderr:'pipe'}));
  const {paletteId}=await call('load_palette',{name:'match-stadium',source:palette});
  const doc=await call('create_document',{name:'stadium',kind:'sprite',width:W,height:H,paletteId});
  await call('rename_layer',{docId:doc.docId,layerId:doc.layers[0],name:'stands-and-infield'});
  await call('draw_grid',{docId:doc.docId,layerId:doc.layers[0],frame:0,x:0,y:0,rows,legend:Object.fromEntries(palette.map((_,i)=>['ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i],i+1]))});
  validation=await call('validate_document',{docId:doc.docId});if(!validation.ok)throw Error(JSON.stringify(validation.errors));
  await call('configure_project',{outputDir:'./public/fx/match'});await call('export_png',{docId:doc.docId,name:'stadium'});
  await call('configure_project',{outputDir:'./art/match'});await call('export_aseprite',{docId:doc.docId,name:'stadium'});
}finally{await client.close();}
// 전체 선수 그림을 유지하면서 pixelfx의 숫자 자세 보간으로 두 선수의 접촉 시점을 맞춘다.
const flatten=p=>Object.fromEntries(Object.entries(p).flatMap(([k,v])=>Array.isArray(v)?[[k+'X',v[0]],[k+'Y',v[1]]]:[[k,v]]));
function sample(motion,t){const f=Math.max(0,t*15),keys=motion.keys;let a=keys[0],b=keys.at(-1);for(let i=1;i<keys.length;i++)if(f<=keys[i].frame){a=keys[i-1];b=keys[i];break;}
  const u=Math.min(1,Math.max(0,(f-a.frame)/(b.frame-a.frame))),mixed=core.lerpPose(flatten(a.pose),flatten(b.pose),u);
  return Object.fromEntries(Object.entries(a.pose).map(([k,v])=>[k,Array.isArray(v)?[mixed[k+'X'],mixed[k+'Y']].map(n=>Math.round(n*100)/100):['leadDir','backDir','leadInFront','farInFront'].includes(k)?(u<.5?a.pose[k]:b.pose[k]):Math.round(mixed[k]*100)/100]));
}
const frames=48,fps=15,release=16,contact=21,tracks={};
for(const kind of['batter','overhand','three_quarter','sidearm','underhand']){
  const m=motionFor(kind==='batter'?'batter':'pitcher',{delivery:kind});
  tracks[kind]=Array.from({length:frames},(_,i)=>sample(m,kind==='batter'
    ? i/fps-(contact/fps-m.impact)
    : i<=release ? i/release*m.impact : m.impact+(i-release)/(44-release)*(m.duration-m.impact)));
}
writeFileSync(join(root,'src/content/matchMotion.json'),JSON.stringify({fps,frames,release,contact,tracks})+'\n');
const sheet=new Uint8ClampedArray(16*16*4*8),frame=core.createFrame(16,16),rgba=new Uint8ClampedArray(16*16*4);
for(let i=0;i<8;i++){
  core.clearFrame(frame);const p=new core.Painter(frame),white=core.hex('#fff7df'),seam=core.hex('#b65c4c');
  if(i===0){p.rect(6,6,4,4,white);p.px(6,7,seam);p.px(9,8,seam);}
  else for(let a=0;a<8;a++){const angle=a*Math.PI/4,r=2+i;p.line(8+Math.cos(angle)*r,8+Math.sin(angle)*r,8+Math.cos(angle)*(r+2),8+Math.sin(angle)*(r+2),white);}
  core.composite(frame,rgba,null);for(let y=0;y<16;y++)sheet.set(rgba.subarray(y*64,(y+1)*64),(y*128+i*16)*4);
}
writeFileSync(join(out,'ball.png'),encodePNG(128,16,sheet));
writeFileSync(join(root,'art/match/report.json'),JSON.stringify({background:{tool:'davidkim9/pixel-art-mcp',commit:execFileSync('git',['-C',mcpRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),calls,validation},motion:{tool:'patch-gg/pixelfx',commit:execFileSync('git',['-C',fxRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),fps,frames,release,contact}},null,2)+'\n');
console.log('MCP stadium + pixelfx actor tracks / ball sheet generated');
