// node frontend/art/render-hair-preview.cjs /path/to/pixelfx
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),cache=new Map();
function load(rel){const name=path.resolve(root,'src',rel),file=fs.existsSync(name+'.ts')?name+'.ts':fs.existsSync(name+'/index.ts')?name+'/index.ts':name;if(cache.has(file))return cache.get(file).exports;const loadedModule={exports:{}};cache.set(file,loadedModule);if(file.endsWith('.json'))return loadedModule.exports=JSON.parse(fs.readFileSync(file,'utf8'));const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function('require','module','exports',js)(n=>load(n.startsWith('@/')?n.slice(2):path.relative(path.join(root,'src'),path.resolve(path.dirname(file),n))),loadedModule,loadedModule.exports);return loadedModule.exports;}
(async()=>{const {pathToFileURL}=require('node:url'),fx=path.resolve(process.argv[2]),{encodePNG}=await import(pathToFileURL(path.join(fx,'tools/lib/png.mjs')).href),{drawAvatar,createAvatarBuffers}=load('lib/character/avatar'),{motionFor,poseAt}=load('lib/character/poses'),{HAIR_STYLES,DEFAULT_LOOK,DEFAULT_GEAR}=load('content/appearance');
 const scale=4,cell=40,cellH=42,cols=7;
 for(const mode of ['bare','cap','helmet','swing']){
 const w=cols*cell*scale,h=Math.ceil(HAIR_STYLES.length/cols)*cellH*scale,rgba=new Uint8Array(w*h*4);for(let i=0;i<rgba.length;i+=4)rgba.set([247,244,238,255],i);
 HAIR_STYLES.forEach((_,hair)=>{const pitcher=mode==='cap',spec={playerType:pitcher?'pitcher':'batter',look:{...DEFAULT_LOOK,hair},gear:pitcher?DEFAULT_GEAR.pitcher:DEFAULT_GEAR.batter,left:false,bareHead:mode==='bare'},motion=motionFor(spec.playerType,spec.gear),frame=drawAvatar(createAvatarBuffers(),spec,poseAt(motion,mode==='swing'?motion.impact:0),{background:false,number:false}),bytes=new Uint8Array(frame.data.buffer);const ox=(hair%cols)*cell*scale+4*scale,oy=Math.floor(hair/cols)*cellH*scale+2*scale;
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){const px=(y+3)*64+(x+19),i=px*4;if(!bytes[i+3])continue;for(let sy=0;sy<scale;sy++)for(let sx=0;sx<scale;sx++)rgba.set(bytes.subarray(i,i+4),((oy+y*scale+sy)*w+ox+x*scale+sx)*4);}
 // 두 자리 번호를 네이티브 3×5 픽셀로 표시한다.
 const digits=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];
 String(hair).padStart(2,'0').split('').forEach((d,n)=>[...digits[+d]].forEach((v,i)=>{if(v==='0')return;for(let sy=0;sy<2;sy++)for(let sx=0;sx<2;sx++)rgba.set([94,85,74,255],(((oy+34*scale)+Math.floor(i/3)*2+sy)*w+ox+4*scale+n*8+(i%3)*2+sx)*4);}));
 });fs.writeFileSync(path.join(root,'art/hair',mode+'-preview.png'),encodePNG(w,h,rgba));}
 console.log('Rendered bare / cap / helmet / swing contact sheets.');})();
