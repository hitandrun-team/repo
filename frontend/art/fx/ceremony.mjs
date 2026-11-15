// 입단식·에필로그 무대와 소품만 그린다. 인물 전체는 게임의 선수 렌더러가 그린다.
// MIT pixelfx (https://github.com/patch-gg/pixelfx). 촬영 플래시는 런타임에서 따로 합성한다.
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
        const trim=hex('#b7b0a4'), muted=hex('#d8d3c9'), blue=hex('#344d70');
        // 반복 엠블럼은 계약 구단에 맞춰 런타임에 올린다. 뒷벽은 작은 셀로 나눈 포토월이다.
        p.rect(17,7,128,65,trim); p.rect(18,8,126,63,shirt);
        for(let row=0;row<3;row++) for(let col=0;col<7;col++) {
          p.rect(18+col*18,22+row*15,18,15,(row+col)%2 ? paper : floor);
          p.rect(24+col*18,33+row*15,6,1,trim);
        }
        p.rect(18,8,126,13,shade); p.rect(18,20,126,1,blue);
        // 낮은 해상도에서도 글자가 뭉개지지 않게 3×5 픽셀 글꼴로 표제를 찍는다.
        const letters={S:['111','100','111','001','111'],I:['111','010','010','010','111'],G:['111','100','101','101','111'],N:['101','111','111','111','101'],D:['110','101','101','101','110'],A:['010','101','111','101','101'],Y:['101','101','010','010','010']};
        [...'SIGNING DAY'].forEach((ch,i)=>letters[ch]?.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1')p.rect(58+i*4+x,10+y,1,1,shirt);})));
        p.rect(27,69,106,3,shade);
        // 계약서·펜·탁상 마이크를 올린 테이블은 인물 뒤에 둬 악수하는 팔과 다리를 가리지 않는다.
        p.rect(47,63,66,3,ink); p.rect(48,62,64,2,blue);
        p.rect(50,66,60,8,shade); p.rect(53,68,54,1,blue);
        p.rect(53,74,2,7,ink); p.rect(105,74,2,7,ink);
        p.rect(73,60,14,2,shirt); p.rect(76,60,7,1,trim);
        stroke(p,85,59,89,58,ink);
        for(const x of [64,96]) {p.rect(x-2,60,5,1,ink);stroke(p,x,59,x+1,54,ink);p.rect(x,53,3,2,ink);}
        // 포토월 밖의 조명과 카메라 삼각대로 계약식의 촬영 공간을 만든다.
        for(const x of [7,152]) {
          p.rect(x,18,1,55,trim);stroke(p,x,69,x-4,77,trim);stroke(p,x,69,x+4,77,trim);
          p.rect(x-5,9,11,10,ink);p.rect(x-4,10,9,7,shirt);p.rect(x-3,11,7,5,muted);
          p.rect(x-1,19,3,2,shade);
          p.rect(x-4,51,9,6,shade);p.rect(x-2,49,4,2,shade);p.rect(x-1,52,4,4,ink);p.rect(x,53,2,2,blue);
          stroke(p,x,57,x,75,ink);stroke(p,x,66,x-4,78,ink);stroke(p,x,66,x+4,78,ink);
        }
        p.rect(19,86,122,3,shade);p.rect(19,89,122,2,blue);p.rect(23,91,114,1,trim);
      }
    },
  };
}
