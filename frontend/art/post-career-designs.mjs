// 160×96 정수 격자로 만든 원화. 팔레트·레이어·PNG 검사는 pixel-art-mcp가 맡는다.
const BASE = ['#192333','#293b50','#485d6b','#82939b','#d9c8ae','#f7ebd1','#59433d','#8c644c','#bb8b60','#c1ad8d','#294a3f','#4d7952','#85a35f','#bac77c','#bad4cf','#344e79','#bf7a72','#dfa76e','#f1ce8c','#65a6ad','#65455b','#9e6573','#e6b490','#fbf2dc'];
export const SCENES = {
  youtuber: { label:'유튜버 · 심야 작업실', actorX:48 },
  entertainer: { label:'예능인 · 방송 무대', actorX:80 },
  manager: { label:'감독 · 더그아웃', actorX:72 },
  coach: { label:'코치 · 실내 훈련장', actorX:35 },
  youth_coach: { label:'유소년 코치 · 오후의 야구장', actorX:49 },
  commentator: { label:'해설위원 · 야간 중계석', actorX:45 },
  academy: { label:'아카데미 · 훈련센터 입구', actorX:119 },
  front_office: { label:'프런트 · 구단 사무실', actorX:52 },
  farmer: { label:'귀농 · 노을 과수원', actorX:41 },
};
class Grid {
  constructor(){ this.data = new Uint8Array(160*96); }
  dot(x,y,c){ x=Math.round(x);y=Math.round(y);if(x>=0&&x<160&&y>=0&&y<96)this.data[y*160+x]=c; }
  rect(x,y,w,h,c){for(let py=Math.round(y);py<y+h;py++)for(let px=Math.round(x);px<x+w;px++)this.dot(px,py,c);}
  line(x,y,bx,by,c){const n=Math.max(1,Math.ceil(Math.max(Math.abs(bx-x),Math.abs(by-y))));for(let i=0;i<=n;i++)this.dot(x+(bx-x)*i/n,y+(by-y)*i/n,c);}
  poly(points,c){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);for(let y=Math.floor(Math.min(...ys));y<=Math.max(...ys);y++)for(let x=Math.floor(Math.min(...xs));x<=Math.max(...xs);x++){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const[a,b]=points[i],[d,e]=points[j];if((b>y+.5)!==(e>y+.5)&&x+.5<(d-a)*(y+.5-b)/(e-b)+a)inside=!inside;}if(inside)this.dot(x,y,c);}}
  ellipse(x,y,rx,ry,c){for(let py=y-ry;py<=y+ry;py++)for(let px=x-rx;px<=x+rx;px++)if(((px-x)/rx)**2+((py-y)/ry)**2<=1)this.dot(px,py,c);}
  frame(x,y,w,h,a,b){this.rect(x,y,w,h,a);this.rect(x+1,y+1,w-2,h-2,b);}
  grain(x,y,w,h,c,step=19){for(let py=y;py<y+h;py++)for(let px=x;px<x+w;px++)if((px*17+py*13)%step===0)this.rect(px,py,2,1,c);}
  rows(){return Array.from({length:96},(_,y)=>Array.from(this.data.subarray(y*160,(y+1)*160),v=>v?'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[v-1]:'_').join(''));}
}
function planks(p,y,a,b){p.rect(0,y,160,96-y,a);for(let yy=y+6;yy<96;yy+=7){p.line(0,yy,160,yy,b);for(let x=(yy%14?4:23);x<160;x+=35)p.line(x,yy-6,x,yy,b);}}
function plant(p,x,y,large=false){const r=large?11:6;p.rect(x-4,y,9,7,8);p.line(x-4,y,x+4,y,18);p.line(x,y,x,y-r*2,11);for(const [dx,dy]of[[-1,-5],[1,-10],[-1,-15]]){p.poly([[x,y+dy+4],[x+dx*r,y+dy],[x+dx*(r-2),y+dy-5],[x+dx*2,y+dy-2]],12);p.line(x,y+dy+2,x+dx*(r-3),y+dy-2,13);}}
function ball(p,x,y,r=3){p.ellipse(x,y,r,r,24);p.line(x-1,y-r+1,x,y,17);p.line(x,y,x-1,y+r-1,17);}
function diamond(p,x,y,r){p.poly([[x,y-r],[x+r,y],[x,y+r],[x-r,y]],18);p.poly([[x,y-r+4],[x+r-4,y],[x,y+r-4],[x-r+4,y]],12);for(const [dx,dy]of[[0,-r+4],[r-4,0],[0,r-4],[-r+4,0]])p.rect(x+dx-1,y+dy-1,2,2,24);p.line(x,y+r,x-r,y,24);p.line(x,y+r,x+r,y,24);}
function camera(p,x,y){p.frame(x,y,20,13,1,2);p.rect(x+2,y+2,13,8,3);p.rect(x+20,y+3,5,7,7);p.rect(x+3,y-3,8,3,1);p.rect(x+4,y+3,2,2,24);p.line(x+10,y+13,x+10,y+30,3);p.line(x+10,y+22,x-1,y+34,3);p.line(x+10,y+22,x+22,y+34,3);}
function foliage(p,x,y,r,light=13){p.ellipse(x,y,r,r*.7,11);for(const[dx,dy,s]of[[-.5,-.1,.7],[.3,-.4,.8],[.6,.1,.6],[-.1,-.4,.65]])p.ellipse(x+dx*r,y+dy*r,r*s,r*s*.65,12);p.ellipse(x-r*.2,y-r*.4,r*.65,r*.3,light);for(let i=0;i<9;i++){let dx=(i*7%17)-8,dy=(i*11%13)-6;p.rect(x+dx,y+dy,3,1,light);}}
function tree(p,x,y,r){p.rect(x-2,y-r*.2,5,r+12,7);p.line(x+1,y+5,x+7,y-5,8);p.line(x,y,x-5,y-7,8);foliage(p,x,y-r*.25,r);}
function skyline(p,y){for(let x=0;x<160;x+=9){const h=8+(x*7%19);p.rect(x,y-h,7,h,2);for(let yy=y-h+3;yy<y-2;yy+=4)for(let xx=x+2;xx<x+6;xx+=3)p.rect(xx,yy,1,1,(xx+yy)%3?19:16);}}
function stadium(p,night=false){p.rect(0,0,160,72,night?1:15);if(night){p.rect(0,28,160,16,16);skyline(p,35);p.ellipse(128,12,5,5,6);}for(let row=0;row<4;row++){const y=35+row*4;p.rect(0,y,160,3,night?2:3);for(let x=row%2*3;x<160;x+=6)p.rect(x,y,3,1,night?4:10);}p.rect(0,51,160,34,12);p.rect(0,51,160,4,11);diamond(p,111,67,17);p.poly([[0,80],[111,71],[160,80],[160,96],[0,96]],11);for(const x of[12,145]){p.rect(x,17,2,24,3);p.frame(x-5,13,13,5,2,6);}}
function net(p,x,y,w,h){for(let xx=x;xx<x+w;xx+=6)p.line(xx,y,xx,y+h,3);for(let yy=y;yy<y+h;yy+=6)p.line(x,yy,x+w,yy,3);p.rect(x,y,w,2,2);p.rect(x,y,2,h,2);p.rect(x+w-2,y,2,h,2);}
export function buildScene(code){
  const back=new Grid(),middle=new Grid(),front=new Grid(),palette=[...BASE];const p=back,m=middle,f=front;
  if(code==='youtuber'){
    palette[0]='#172331';palette[1]='#263547';palette[2]='#3d5363';
    p.rect(0,0,160,96,2);p.rect(0,0,24,70,1);for(let x=3;x<23;x+=4)p.rect(x,3,2,66,3);
    p.poly([[24,0],[160,0],[160,69],[24,64]],16);p.rect(27,6,125,2,3);
    for(let y=15;y<50;y+=10)for(let x=85;x<151;x+=11){p.rect(x,y,9,8,2);p.line(x+1,y+1,x+7,y+1,3);}
    p.frame(29,10,45,29,7,8);p.frame(32,13,39,23,1,2);ball(p,51,24,8);p.line(36,33,46,16,9);
    planks(p,69,7,8);p.poly([[22,76],[74,72],[101,95],[5,95]],16);p.grain(25,79,54,13,3,31);
    m.rect(85,44,67,3,8);m.rect(88,47,2,5,7);for(let x=90;x<125;x+=5)m.rect(x,35-x%4,3,9+x%4,x%2?9:20);ball(m,136,39,4);
    m.frame(94,53,33,20,1,3);m.rect(97,56,27,13,16);for(let i=0;i<6;i++)m.rect(100+i*3,61-i%3,2,5+i%3,20);m.rect(107,73,5,5,1);
    m.line(81,41,81,73,3);m.ellipse(81,34,8,9,19);m.ellipse(81,34,5,6,2);m.line(76,73,87,73,1);
    plant(m,144,71,true);camera(m,119,62);
    f.rect(18,67,71,4,9);f.rect(18,71,71,3,7);f.rect(22,74,4,22,7);f.rect(80,74,4,22,7);f.poly([[28,66],[56,65],[62,67],[28,67]],4);
    f.line(72,67,66,52,1);f.rect(63,45,5,9,1);f.rect(64,46,3,3,3);f.ellipse(62,64,4,2,1);
  }else if(code==='entertainer'){
    palette[20]='#56364c';palette[21]='#95596a';
    p.rect(0,0,160,96,1);p.rect(18,0,124,67,21);p.poly([[36,0],[124,0],[139,65],[21,65]],22);
    p.frame(43,13,74,39,9,2);p.frame(46,16,68,33,1,16);for(let x=49;x<113;x+=4)p.line(x,19,x,46,2);
    ball(p,80,32,11);p.poly([[64,22],[68,32],[64,42],[59,38],[59,26]],19);p.poly([[96,22],[92,32],[96,42],[101,38],[101,26]],19);
    for(const x of[0,141]){p.rect(x,0,19,71,21);for(let dx=2;dx<19;dx+=5)p.rect(x+dx,0,2,71,22);p.poly([[x,0],[x+19,0],[x+14,47],[x+3,47]],21);p.rect(x+4,46,12,3,9);}
    p.rect(0,1,160,7,1);for(let x=20;x<145;x+=24){p.rect(x,6,8,5,3);p.rect(x-1,10,10,3,19);}
    p.rect(10,67,140,29,2);p.poly([[31,68],[129,68],[148,87],[12,87]],16);p.poly([[42,70],[118,70],[130,82],[30,82]],3);p.rect(12,87,136,3,9);p.rect(8,91,144,3,2);
    for(const x of[23,130]){m.frame(x,51,9,14,1,2);m.ellipse(x+4,58,3,4,3);m.rect(x+3,64,3,8,1);}
    camera(f,4,60);camera(f,132,63);f.rect(0,94,160,2,1);
  }else if(code==='manager'){
    stadium(p);p.rect(0,0,160,10,7);p.rect(0,10,160,4,8);p.rect(0,14,160,2,1);
    p.poly([[0,13],[31,13],[31,59],[0,66]],2);for(let x=3;x<29;x+=5)p.line(x,16,x,59,3);
    p.rect(33,14,3,49,7);p.rect(153,14,7,50,7);p.rect(36,57,117,4,8);p.rect(36,61,124,9,7);p.line(39,64,151,64,9);
    planks(p,70,8,7);m.rect(96,68,55,4,9);m.rect(96,72,55,3,7);m.rect(99,75,3,12,7);m.rect(145,75,3,12,7);m.rect(96,60,55,5,8);m.line(98,61,148,61,9);
    m.frame(3,24,23,25,1,12);diamond(m,15,36,8);m.line(13,40,18,30,6);
    for(let x=5;x<25;x+=7){m.rect(x,60,4,9,15);m.rect(x+1,58,2,2,3);}
    m.ellipse(111,66,5,3,2);m.rect(109,67,10,2,1);m.rect(127,64,8,4,6);m.rect(127,64,8,1,10);
    f.rect(0,89,160,7,7);f.rect(0,88,160,2,9);f.rect(4,79,24,9,8);f.rect(7,81,18,2,9);
  }else if(code==='coach'){
    p.rect(0,0,160,96,4);p.poly([[0,0],[160,0],[160,30],[0,22]],3);p.poly([[0,22],[160,30],[160,70],[0,66]],10);
    for(const x of[0,44,94,147]){p.line(x,0,x+18,27,2);p.line(x+2,0,x+20,27,2);}
    for(const x of[20,75,127]){p.poly([[x,9],[x+25,12],[x+25,15],[x,12]],6);}
    p.rect(0,67,160,29,11);p.poly([[68,35],[150,35],[156,96],[49,96]],12);p.poly([[83,39],[133,39],[144,96],[68,96]],13);
    for(let x=0;x<160;x+=24)p.line(x,96,93+(x-80)*.25,37,11);p.line(71,87,139,87,6);
    net(m,71,31,77,42);m.line(71,32,56,94,2);m.line(148,32,159,94,2);m.line(71,32,148,32,1);
    m.poly([[109,82],[115,82],[119,86],[112,91],[105,86]],6);m.rect(142,46,3,24,8);m.rect(148,48,3,22,8);m.rect(141,44,5,13,9);m.rect(147,46,5,12,9);m.rect(138,71,18,3,2);
    m.frame(10,33,19,13,3,2);m.line(13,39,25,39,20);m.rect(20,36,3,3,19);
    f.rect(67,73,14,17,3);f.ellipse(74,73,7,3,5);for(const[x,y]of[[70,72],[76,72],[73,69]])ball(f,x,y,2);f.line(69,87,79,87,4);f.rect(6,86,20,6,7);f.line(7,87,24,87,9);
  }else if(code==='youth_coach'){
    p.rect(0,0,160,96,15);p.ellipse(125,13,8,8,6);p.rect(16,12,19,3,24);p.rect(21,9,10,3,24);p.rect(84,20,22,3,24);
    p.poly([[0,39],[23,28],[54,37],[89,30],[119,38],[160,28],[160,96],[0,96]],13);p.rect(0,54,160,42,14);
    for(const[x,y,r]of[[8,35,17],[149,33,19],[104,37,10]])tree(p,x,y,r);
    p.poly([[0,81],[87,57],[160,77],[160,96],[0,96]],18);p.poly([[61,96],[104,68],[150,96]],9);diamond(p,112,74,18);
    for(let x=67;x<160;x+=7)p.line(x,46,x,63,10);p.line(67,46,160,46,4);p.line(67,56,160,56,10);
    for(const[x,y]of[[88,59],[129,57],[146,66]]){m.rect(x-3,y+5,7,9,6);m.rect(x-2,y+14,2,6,2);m.rect(x+2,y+14,2,6,2);m.ellipse(x,y+1,3,3,23);m.rect(x-3,y-2,7,2,16);m.line(x-3,y+7,x-6,y+11,23);m.line(x+4,y+7,x+6,y+11,23);}
    for(const x of[75,111,150]){f.poly([[x,84],[x-3,91],[x+3,91]],18);f.rect(x-4,91,9,2,6);f.rect(x-2,88,5,1,6);}
    f.poly([[0,87],[21,82],[22,96],[0,96]],11);foliage(f,5,94,15);ball(f,119,88,2);
  }else if(code==='commentator'){
    stadium(p,true);p.rect(0,0,160,5,1);p.rect(0,5,8,91,1);p.rect(152,5,8,91,1);p.rect(75,5,3,60,2);p.rect(128,5,3,60,2);
    p.rect(8,57,144,4,4);p.rect(8,61,144,35,2);for(let x=8;x<152;x+=14)p.line(x,63,x,96,3);
    m.frame(98,46,27,17,1,3);m.rect(101,49,21,11,16);diamond(m,111,54,5);m.rect(109,63,5,3,1);
    m.line(73,65,65,44,1);m.line(65,44,61,36,1);m.frame(58,32,6,10,1,3);m.rect(59,33,3,3,4);
    f.poly([[8,65],[150,65],[160,76],[0,76]],8);f.rect(0,76,160,20,7);f.rect(0,76,160,2,9);for(let x=10;x<160;x+=13)f.rect(x,80,7,10,8);
    f.poly([[29,67],[48,67],[52,72],[27,72]],6);f.line(31,69,46,69,10);f.rect(68,68,6,5,6);f.rect(73,69,2,3,9);
    f.ellipse(140,68,6,5,1);f.ellipse(140,68,4,3,8);f.rect(134,68,3,6,2);f.rect(143,68,3,6,2);
  }else if(code==='academy'){
    p.rect(0,0,160,96,15);p.rect(0,47,160,49,5);p.rect(12,13,143,61,4);p.poly([[12,13],[126,13],[137,3],[23,3]],3);p.poly([[126,13],[155,13],[155,74],[126,70]],3);
    p.rect(17,20,132,15,16);p.rect(17,20,132,2,20);p.rect(17,33,132,2,1);ball(p,80,27,5);p.line(59,30,66,24,6);p.line(101,30,94,24,6);
    for(const x of[19,52]){p.frame(x,42,28,29,2,15);p.rect(x+2,44,24,12,20);p.line(x+4,46,x+12,54,6);p.line(x+18,44,x+25,51,6);p.rect(x+2,58,24,2,4);}
    p.frame(88,39,33,34,1,15);p.rect(90,41,29,30,3);p.rect(92,42,25,25,11);net(p,93,43,23,21);p.rect(103,41,2,31,4);p.rect(108,56,1,4,6);
    p.poly([[10,35],[155,35],[159,41],[5,41]],16);for(let x=8;x<158;x+=14)p.poly([[x,36],[x+6,36],[x+8,40],[x-2,40]],20);
    p.poly([[86,74],[124,74],[141,96],[72,96]],12);p.line(89,76,80,96,14);p.line(121,76,132,96,14);p.line(0,84,75,84,10);p.line(144,84,160,84,10);
    plant(m,14,68,true);plant(m,149,69,true);m.rect(26,74,30,3,8);m.rect(29,77,3,6,7);m.rect(51,77,3,6,7);f.rect(0,94,160,2,4);
  }else if(code==='front_office'){
    p.rect(0,0,160,96,5);p.poly([[0,0],[160,0],[149,8],[0,8]],10);p.rect(0,9,160,2,8);
    p.frame(77,13,72,41,7,17);p.rect(79,15,68,15,18);p.ellipse(125,29,10,10,19);p.rect(79,35,68,17,17);
    for(let x=81;x<147;x+=9){const h=7+(x*7%18);p.rect(x,52-h,7,h,3);for(let yy=54-h;yy<50;yy+=4)p.rect(x+2,yy,2,1,19);}
    p.rect(99,15,2,37,6);p.rect(126,15,2,37,6);p.rect(79,37,68,2,6);p.rect(75,53,76,3,8);
    p.frame(8,21,20,25,7,6);ball(p,18,31,6);p.rect(12,41,12,1,10);p.rect(31,52,2,20,8);
    planks(p,72,9,8);m.frame(133,59,20,27,7,8);m.rect(135,61,16,8,10);m.rect(135,72,16,10,10);for(const y of[64,75])m.rect(141,y,4,1,7);
    plant(m,143,56);m.frame(91,48,23,15,1,3);m.rect(94,51,17,9,20);m.rect(101,63,4,5,1);
    f.poly([[13,66],[113,66],[124,78],[5,78]],9);f.rect(5,78,119,3,7);f.rect(13,81,7,15,7);f.rect(110,81,7,15,7);f.rect(21,82,25,14,8);f.line(24,88,43,88,9);
    f.poly([[67,69],[82,69],[88,74],[65,74]],6);f.line(69,71,81,71,10);f.line(86,73,91,69,2);f.line(21,69,21,52,7);f.poly([[14,53],[29,53],[26,47],[17,47]],12);f.rect(17,53,9,2,19);
  }else if(code==='farmer'){
    p.rect(0,0,160,96,18);p.rect(0,22,160,13,17);p.ellipse(114,27,15,15,19);p.rect(13,11,30,2,6);p.rect(18,8,16,3,6);p.rect(64,18,21,2,6);
    p.poly([[0,47],[18,32],[40,37],[69,28],[93,40],[131,32],[160,42],[160,96],[0,96]],13);p.poly([[0,61],[34,45],[67,56],[105,42],[160,57],[160,96],[0,96]],12);
    p.poly([[0,83],[84,64],[160,68],[160,96],[0,96]],9);for(let y=75;y<96;y+=7)p.line(75,y,160,y+8,7);
    p.rect(114,46,32,24,8);p.poly([[109,47],[129,32],[151,47]],7);p.poly([[115,46],[129,37],[144,46]],9);p.frame(125,55,12,15,7,10);p.line(126,56,135,68,6);p.line(135,56,126,68,6);p.frame(117,51,5,6,7,19);
    for(const[x,y,r]of[[9,44,18],[83,46,15],[151,57,17]]){tree(m,x,y,r);for(const[dx,dy]of[[-6,-9],[5,-5],[0,-16],[-3,1]]){m.ellipse(x+dx,y+dy,2,2,17);m.dot(x+dx,y+dy-1,19);}}
    f.rect(93,76,18,13,7);f.rect(94,78,16,2,9);f.rect(94,84,16,2,9);for(let x=96;x<110;x+=5){f.ellipse(x,74,3,3,17);f.rect(x,71,1,2,11);}
    f.poly([[0,90],[63,84],[65,96],[0,96]],11);f.grain(0,90,60,6,13,17);f.line(136,68,131,87,7);f.poly([[128,84],[135,86],[133,91],[127,89]],3);
  }else throw new Error(`Unknown career background: ${code}`);
  return {palette,layers:[{name:'distant',grid:back},{name:'room-and-props',grid:middle},{name:'foreground',grid:front}]};
}
