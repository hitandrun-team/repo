// 히트앤런의 입단식·에필로그. pixelfx Painter로 몸·무대를 그리고 선수 얼굴은 게임의 원래 그림을 합성한다.
// MIT pixelfx (https://github.com/patch-gg/pixelfx). 장면에는 효과의 빛·불꽃을 넣지 않고 연기 동작만 쓴다.
export function makeEffect(core, scene = 'handshake') {
  const { hex } = core;
  const ink = hex('#1f1b16'), suit = hex('#23395d'), shade = hex('#182a47'), paper = hex('#f7f4ee'), shirt = hex('#fdfbf7'), floor = hex('#e3dcd0'), skin = hex('#d9a17c');
  const stroke = (p,x,y,x2,y2,c,w=1) => { for(let dx=0;dx<w;dx++) p.line(x+dx-Math.floor(w/2),y,x2+dx-Math.floor(w/2),y2,c); };
  const body = (p,x,side,t) => {
    // 동작 순서: 입장 → 팔 내밀기 → 맞잡고 멈춤 → 짧은 두 번의 악수 → 기념 촬영
    const reach = scene === 'handshake' ? Math.max(0, Math.min(1, (t - .55) / .4)) : .18 + Math.sin(t * Math.PI) * .08;
    const bob = t > 1 && t < 1.8 ? Math.round(Math.sin((t-1)*Math.PI*5)*1.5) : 0;
    p.rect(x-11,35,22,29,ink); p.rect(x-10,36,20,26,suit);
    p.rect(x-9,36,5,25,shade); p.rect(x-4,35,8,21,shirt);
    p.rect(x-1,39,2,16,shade); stroke(p,x-7,36,x-2,47,floor); stroke(p,x+7,36,x+2,47,floor);
    p.rect(x-9,64,7,20,shade); p.rect(x+2,64,7,20,shade);
    p.rect(x-11,83,10,3,ink); p.rect(x+1,83,11,3,ink);
    const hx = x + side*(12+24*reach), hy = 62-10*reach+bob;
    stroke(p,x+side*8,40,x+side*15,54+2*reach,suit,6);
    stroke(p,x+side*15,54+2*reach,hx,hy,suit,5);
    p.rect(hx-3,hy-2,6,4,skin);
    stroke(p,x-side*10,41,x-side*13,61,shade,5); p.rect(x-side*13-2,61,4,5,skin);
  };
  return {
    meta: { name: `Career ${scene}`, size:[160,96], origin:[0,0], duration:3.2, fps:12, loop:false, options:{} },
    draw(p,t) {
      if (t >= 3.2) return;
      p.rect(0,0,160,96,paper); p.rect(0,72,160,24,floor);
      stroke(p,8,71,152,71,ink); p.rect(14,14,132,2,floor);
      if(scene === 'handshake') {
        p.rect(61,23,38,13,floor); p.rect(65,26,30,7,shirt);
        const walk = Math.round(12*(1-Math.min(1,t/.55)));
        body(p,44-walk,1,t); body(p,116+walk,-1,t);
        p.rect(18,88,124,2,shade);
      } else {
        body(p,50,1,t);
        if(['youtuber','entertainer','commentator'].includes(scene)) {
          p.rect(101,28,26,20,ink); p.rect(104,31,20,14,suit); p.rect(127,33,8,9,shade);
          stroke(p,114,48,102,80,shade,2); stroke(p,114,48,127,80,shade,2);
          p.rect(107,33,2,2,t%1<.5?shirt:floor);
          if(scene !== 'youtuber') { p.rect(80,47,4,14,shade); p.rect(79,43,6,6,ink); }
        } else if(['manager','coach','youth_coach','academy'].includes(scene)) {
          p.rect(92,23,50,36,shade); p.rect(95,26,44,30,shirt);
          stroke(p,116,30,131,41,suit); stroke(p,131,41,116,52,suit); stroke(p,116,52,101,41,suit); stroke(p,101,41,116,30,suit);
          const bx=103+Math.round(Math.min(1,t/2)*24); p.rect(bx,40,3,3,ink);
          stroke(p,101,59,98,81,ink,2); stroke(p,134,59,138,81,ink,2);
        } else if(scene === 'farmer') {
          for(let x=95;x<145;x+=15) { stroke(p,x,76,x,52,suit,2); p.rect(x-7,53,7,4,shade); p.rect(x,59,8,4,suit); }
          p.rect(90,77,57,5,shade);
        } else {
          p.rect(88,55,59,6,suit); p.rect(92,61,4,22,ink); p.rect(139,61,4,22,ink);
          p.rect(105,44,23,10,shirt); stroke(p,109,47,124,47,shade); stroke(p,109,50,119,50,shade);
        }
      }
    },
  };
}
