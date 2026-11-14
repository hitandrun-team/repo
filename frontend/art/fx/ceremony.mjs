// 입단식·에필로그 무대와 소품만 그린다. 인물 전체는 게임의 선수 렌더러가 그린다.
// MIT pixelfx (https://github.com/patch-gg/pixelfx). 장면에는 효과의 빛·불꽃을 넣지 않고 연기 동작만 쓴다.
export function makeEffect(core, scene = 'handshake') {
  const { hex } = core;
  const ink = hex('#1f1b16'), suit = hex('#23395d'), shade = hex('#182a47'), paper = hex('#f7f4ee'), shirt = hex('#fdfbf7'), floor = hex('#e3dcd0');
  const stroke = (p,x,y,x2,y2,c,w=1) => { for(let dx=0;dx<w;dx++) p.line(x+dx-Math.floor(w/2),y,x2+dx-Math.floor(w/2),y2,c); };
  return {
    meta: { name: `Career ${scene}`, size:[160,96], origin:[0,0], duration:3.2, fps:12, loop:false, options:{} },
    draw(p,t) {
      if (t >= 3.2) return;
      p.rect(0,0,160,96,paper); p.rect(0,72,160,24,floor);
      stroke(p,8,71,152,71,ink); p.rect(14,14,132,2,floor);
      if(scene === 'handshake') {
        p.rect(61,23,38,13,floor); p.rect(65,26,30,7,shirt);
        p.rect(18,88,124,2,shade);
      } else {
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
