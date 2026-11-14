// 사용: node art/render-post-career-mcp.mjs /path/to/pixel-art-mcp
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { SCENES, buildScene } from './post-career-designs.mjs';
const mcpRoot=resolve(process.argv[2] ?? ''),root=resolve(import.meta.dirname,'..');
if(!process.argv[2])throw new Error('빌드한 pixel-art-mcp 저장소 경로를 넘겨 주세요.');
const require=createRequire(join(mcpRoot,'package.json'));
const {Client}=await import(pathToFileURL(require.resolve('@modelcontextprotocol/sdk/client/index.js')).href);
const {StdioClientTransport}=await import(pathToFileURL(require.resolve('@modelcontextprotocol/sdk/client/stdio.js')).href);
const client=new Client({name:'hitandrun-background-author',version:'1.0.0'});
const transport=new StdioClientTransport({command:process.execPath,args:[join(mcpRoot,'dist/index.js'),'--root',root],stderr:'pipe'});
let calls=0;
async function call(name,args){calls++;const result=await client.callTool({name,arguments:args});const data=JSON.parse(result.content.find(c=>c.type==='text')?.text??'{}');if(result.isError)throw new Error(`${name}: ${JSON.stringify(data)}`);return {data,content:result.content};}
const report={tool:'davidkim9/pixel-art-mcp',version:JSON.parse(readFileSync(join(mcpRoot,'package.json'),'utf8')).version,sourceCommit:execFileSync('git',['-C',mcpRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),scenes:[]};
try{
  await client.connect(transport);
  const available=await client.listTools();
  for(const tool of ['draw_grid','add_layer','validate_document','export_png','export_aseprite'])if(!available.tools.some(t=>t.name===tool))throw new Error(`Missing MCP tool: ${tool}`);
  for(const [code,stage]of Object.entries(SCENES)){
    const {palette,layers}=buildScene(code);
    const loaded=await call('load_palette',{name:code,source:palette});
    const created=await call('create_document',{name:code,kind:'sprite',width:160,height:96,paletteId:loaded.data.paletteId});
    const docId=created.data.docId,layerIds=[created.data.layers[0]];
    await call('rename_layer',{docId,layerId:layerIds[0],name:layers[0].name});
    const legend=Object.fromEntries(palette.map((_,i)=>['ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i],i+1]));
    for(let i=0;i<layers.length;i++){
      if(i>0)layerIds.push((await call('add_layer',{docId,name:layers[i].name})).data.layerId);
      await call('draw_grid',{docId,layerId:layerIds[i],frame:0,x:0,y:0,rows:layers[i].grid.rows(),legend});
    }
    const checked=await call('validate_document',{docId});if(!checked.data.ok)throw new Error(JSON.stringify(checked.data.errors));
    await call('configure_project',{outputDir:'./art/ceremonies'});
    await call('export_aseprite',{docId,name:code});
    const preview=await call('render_preview',{docId,scale:3,grid:false});
    writeFileSync(join(root,'art/ceremonies',`${code}-preview.png`),Buffer.from(preview.content.find(c=>c.type==='image').data,'base64'));
    await call('set_layer_visibility',{docId,layerId:layerIds[2],visible:false});
    await call('configure_project',{outputDir:'./public/fx/ceremonies/backdrops'});
    await call('export_png',{docId,name:code});
    await call('set_layer_visibility',{docId,layerId:layerIds[0],visible:false});
    await call('set_layer_visibility',{docId,layerId:layerIds[1],visible:false});
    await call('set_layer_visibility',{docId,layerId:layerIds[2],visible:true});
    await call('configure_project',{outputDir:'./public/fx/ceremonies/foregrounds'});
    await call('export_png',{docId,name:code});
    // 기존 12fps/38장 재생 규격은 유지한다. 인물의 시간은 게임에서 별도로 합성한다.
    const input=join(root,'public/fx/ceremonies/backdrops',`${code}.png`);
    const frame=await sharp(input).ensureAlpha().png().toBuffer();
    await sharp({create:{width:1280,height:480,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(Array.from({length:38},(_,i)=>({input:frame,left:i%8*160,top:Math.floor(i/8)*96}))).png({palette:true}).toFile(join(root,'public/fx/ceremonies',`${code}.png`));
    report.scenes.push({code,...stage,paletteColors:palette.length,layers:layers.map(l=>l.name),errors:checked.data.errors,warnings:checked.data.warnings.map(w=>({check:w.check,message:w.message}))});
    console.log(`${code}: MCP indexed PNG + foreground + editable Aseprite`);
  }
  mkdirSync(join(root,'art/ceremonies'),{recursive:true});
  writeFileSync(join(root,'art/ceremonies','mcp-report.json'),JSON.stringify({...report,toolCalls:calls},null,2)+'\n');
  writeFileSync(join(root,'src/content','ceremonyScenes.json'),JSON.stringify(SCENES,null,2)+'\n');
}finally{await client.close();}
