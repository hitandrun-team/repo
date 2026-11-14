// 입단식·에필로그 무대와 소품만 그린다. 인물 전체는 게임의 선수 렌더러가 그린다.
// MIT pixelfx (https://github.com/patch-gg/pixelfx). 장면에는 효과의 빛·불꽃을 넣지 않고 연기 동작만 쓴다.
export function makeEffect(core, scene = 'handshake') {
  const { hex } = core;
  const ink = hex('#1f1b16'), shade = hex('#182a47'), paper = hex('#f7f4ee'), shirt = hex('#fdfbf7'), floor = hex('#e3dcd0');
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
      }
    },
  };
}
