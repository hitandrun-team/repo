// 재생용 시트와 검토용 콘택트 시트. 사용: node art/render-ceremonies.mjs ../../pixelfx [검토 출력 폴더]
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { makeEffect } from './fx/ceremony.mjs';
const root=resolve(process.argv[2]);
const core=await import(pathToFileURL(resolve(root,'src/core/index.js')).href);
const {encodePNG}=await import(pathToFileURL(resolve(root,'tools/lib/png.mjs')).href);
const output=resolve('public/fx/ceremonies'); mkdirSync(output,{recursive:true});
for(const scene of ['handshake','youtuber','entertainer','manager','coach','youth_coach','commentator','academy','front_office','farmer']) {
  if(scene !== 'handshake') {
    const frame=await sharp(resolve(output,'backdrops',`${scene}.png`)).ensureAlpha().png().toBuffer();
    const sheet=await sharp({create:{width:1280,height:480,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(Array.from({length:38},(_,i)=>({input:frame,left:i%8*160,top:Math.floor(i/8)*96}))).png({palette:true}).toBuffer();
    writeFileSync(resolve(output,`${scene}.png`),sheet);
    if(process.argv[3]) {mkdirSync(process.argv[3],{recursive:true});writeFileSync(resolve(process.argv[3],`${scene}.png`),sheet);}
    continue;
  }
  const effect=makeEffect(core,scene), w=160,h=96,cols=8,frames=38;
  const pixels=new Uint8ClampedArray(w*cols*h*5*4), frame=core.createFrame(w,h),rgba=new Uint8ClampedArray(w*h*4);
  const fx=core.createFx(effect,{x:0,y:0});
  for(let i=0;i<frames;i++) {
    core.clearFrame(frame); fx.draw(frame,'front'); core.composite(frame,rgba,null);
    for(let y=0;y<h;y++) pixels.set(rgba.subarray(y*w*4,(y+1)*w*4),((Math.floor(i/cols)*h+y)*w*cols+(i%cols)*w)*4);
    fx.update(1/12);
  }
  writeFileSync(resolve(output,`${scene}.png`),encodePNG(w*cols,h*5,pixels));
  if(process.argv[3]) {mkdirSync(process.argv[3],{recursive:true});writeFileSync(resolve(process.argv[3],`${scene}.png`),encodePNG(w*cols,h*5,pixels));}
}
console.log('pixelfx: 입단식과 진로별 9개 장면 시트 생성');
