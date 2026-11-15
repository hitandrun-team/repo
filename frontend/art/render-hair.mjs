// pixelfx Painter/Layer로 팔레트 교체 가능한 헤어 마스크를 만든다. 런타임 의존성은 추가하지 않는다.
// node frontend/art/render-hair.mjs /path/to/pixelfx
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { HAIR_DESIGNS } from './hair/designs.mjs';
const fx=resolve(process.argv[2]),root=resolve(import.meta.dirname,'..');
const core=await import(pathToFileURL(join(fx,'src/core/index.js')).href);
const {Layer}=await import(pathToFileURL(join(fx,'src/fx/pickups/_lib.js')).href);
const {encodePNG}=await import(pathToFileURL(join(fx,'tools/lib/png.mjs')).href);
const W=32,H=36,C=[core.hex('#010101'),core.hex('#020202'),core.hex('#030303')];
function layer(){const l=new Layer(W,H);l.begin(0,0);return l;}
function pack(l){const pts=[...l.f.color].flatMap((c,i)=>c?[[i%W,Math.floor(i/W)]]:[]);if(!pts.length)return {x:0,y:0,rows:[]};const x0=Math.min(...pts.map(p=>p[0])),x1=Math.max(...pts.map(p=>p[0])),y0=Math.min(...pts.map(p=>p[1])),y1=Math.max(...pts.map(p=>p[1]));return {x:x0-16,y:y0-16,rows:Array.from({length:y1-y0+1},(_,y)=>Array.from({length:x1-x0+1},(_,x)=>{const c=l.get(x+x0,y+y0);return c?String(c&255):'.';}).join(''))};}
function recolor(l,d){const raw=new Uint32Array(l.f.color);l.map((x,y)=>{const i=y*W+x;return !raw[i+1]||!raw[i+W]?C[0]:(!raw[i-1]||!raw[i-W])&&y<13?C[2]:C[1];});
 const stroke=(points,c)=>{for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]));for(let k=0;k<=n;k++){const x=Math.round(a[0]+(b[0]-a[0])*k/n),y=Math.round(a[1]+(b[1]-a[1])*k/n);if(raw[y*W+x])l.set(x,y,c);}}};
 // 긴 광택 띠 대신 짧은 가닥 묶음으로 끊어 모자처럼 반짝이는 경계를 줄인다.
 if(d.light)for(let i=1;i<d.light.length;i++){const a=d.light[i-1],b=d.light[i];const end=[Math.round(a[0]+(b[0]-a[0])*.6),Math.round(a[1]+(b[1]-a[1])*.6)];stroke([a,end],C[2]);}
 if(d.shade)stroke(d.shade,C[0]);
 if(d.part){stroke([[20,7],[23,10]],C[2]);}if(d.curls){for(const [x,y]of [[15,6],[20,8],[10,10],[18,11]])stroke([[x,y],[x+1,y],[x+1,y+1]],C[2]);}
 if(d.undercut)for(let y=14;y<19;y++)for(let x=7;x<10;x++)if(raw[y*W+x])l.set(x,y,C[0]);return l;}
function back(d){const l=layer(),p=l.q;p.poly([[6,11],[12,10],[12,18],[10,20],[6,18]],C[1]);
 if(d.back==='wave'||d.back==='curl')p.poly([[5,12],[11,12],[12,22],[10,25],[6,24],[4,20]],C[1]);
 if(d.back==='long'||d.back==='wolf'||d.back==='long-short'){const end=d.back==='long'?29:d.back==='wolf'?27:24;p.poly([[5,11],[12,10],[13,21],[12,end-2],[9,end],[5,end-1],[3,end-4],[4,19]],C[1]);}
 if(d.back==='pony'){p.ellipse(5,15,3,3,C[1]);p.poly([[4,16],[8,17],[9,22],[7,28],[4,30],[3,27],[5,23],[3,20]],C[1]);}
 if(d.back==='bun'){p.ellipse(5,11,4,4,C[1]);p.poly([[5,14],[10,13],[11,20],[7,23],[5,20]],C[1]);}
 if(d.label==='빡빡이'){l.f.color.fill(0);p.poly([[8,12],[11,12],[10,17],[8,17]],C[1]);}
 return recolor(l,{light:[[6,15],[7,18],[7,22]]});}
const generated=HAIR_DESIGNS.map(d=>{const f=layer();f.q.poly(d.front,C[1]);const b=back(d);const cf=layer();if(d.label!=='빡빡이'){cf.q.poly([[7,10],[26,10],[25,13],[20,12],[16,13],[12,12],[10,14],[9,17],[7,18]],C[1]);if(d.label==='올백'||d.label==='크루컷')for(let y=12;y<14;y++)for(let x=11;x<25;x++)cf.set(x,y,0);}
 const cb=layer();for(let y=11;y<H;y++)for(let x=0;x<W;x++)if(b.get(x,y))cb.set(x,y,b.get(x,y));
 return {label:d.label,front:pack(recolor(f,d)),back:pack(b),coveredFront:pack(recolor(cf,{})),coveredBack:pack(cb)};});
const target=join(root,'src/content/hairArt.ts');writeFileSync(target,'// pixelfx로 생성. 수정 원본: art/hair/designs.mjs, 재생성: art/render-hair.mjs\nexport type HairLayer = { x: number; y: number; rows: string[] };\nexport type HairArt = { label: string; front: HairLayer; back: HairLayer; coveredFront: HairLayer; coveredBack: HairLayer };\nexport const HAIR_ART: HairArt[] = '+JSON.stringify(generated,null,2)+';\n');
const preview=core.createFrame(7*40,2*48);const out=new core.Painter(preview);generated.forEach((d,i)=>{const x=i%7*40,y=Math.floor(i/7)*48;out.rect(x,y,38,46,core.hex('#efe9df'));const palette=[core.hex('#472a1b'),core.hex('#6e452e'),core.hex('#a67850')];for(const name of ['back','front']){const m=d[name];m.rows.forEach((row,yy)=>[...row].forEach((c,xx)=>{if(c!=='.')out.px(x+20+m.x+xx,y+20+m.y+yy,palette[Number(c)-1]);}));}out.text(String(i),x+3,y+36,core.hex('#1f1b16'));});
const output=join(root,'art/hair');mkdirSync(output,{recursive:true});writeFileSync(join(output,'masks.png'),encodePNG(preview.w,preview.h,core.composite(preview,new Uint8ClampedArray(preview.w*preview.h*4),null)));
writeFileSync(join(output,'report.json'),JSON.stringify({generator:'pixelfx 0.3.1 Painter/Layer',styles:generated.length,source:'https://github.com/patch-gg/pixelfx',license:'MIT',sourceCommit:'5294518ce7c72e48b6100a744596e0acf57f2826',anchor:[16,16],size:[W,H],runtime:'palette-index masks; no new dependency'},null,2)+'\n');console.log('Generated '+generated.length+' hair styles.');
