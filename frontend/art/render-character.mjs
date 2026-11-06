// SD 선수 그림을 art/preview에 PNG로 뽑고, 목업과 나란히 비교하는 그림을 만든다.
//   node art/render-character.mjs <목업 그림 경로>

import { join, resolve } from "node:path";
import sharp from "sharp";
import { HEIGHT, WIDTH, drawBatter, drawPitcher } from "./sd-character.mjs";

const output = resolve(import.meta.dirname, "preview");
const [mockup] = process.argv.slice(2);
const SCALE = 3;

function raw(pixels) {
  return sharp(Buffer.from(pixels.data.buffer), { raw: { width: pixels.width, height: pixels.height, channels: 4 } });
}

async function scaled(pixels) {
  return raw(pixels).resize(WIDTH * SCALE, HEIGHT * SCALE, { kernel: "nearest" }).png().toBuffer();
}

const pitcher = drawPitcher();
const batter = drawBatter();
await raw(pitcher).png().toFile(join(output, "pitcher-idle.png"));
await raw(batter).png().toFile(join(output, "batter-idle.png"));

const FIELD = { r: 214, g: 228, b: 226, alpha: 1 };
const cardWidth = WIDTH * SCALE;
const cardHeight = HEIGHT * SCALE;
const gap = 12;
const pieces = [
  { input: await scaled(pitcher), left: cardWidth + gap, top: 0 },
  { input: await scaled(batter), left: (cardWidth + gap) * 3, top: 0 },
];
if (mockup) {
  const crop = (left) =>
    sharp(mockup).extract({ left, top: 255, width: 296, height: 460 }).resize(cardWidth, cardHeight, { kernel: "nearest" }).png().toBuffer();
  pieces.push({ input: await crop(40), left: 0, top: 0 }, { input: await crop(797), left: (cardWidth + gap) * 2, top: 0 });
}
await sharp({ create: { width: (cardWidth + gap) * 4, height: cardHeight, channels: 4, background: FIELD } })
  .composite(pieces)
  .png()
  .toFile(join(output, "compare.png"));

// 얼굴을 크게 비교한다. 위가 목업, 아래가 제작본이다
if (mockup) {
  const ZOOM = 6;
  const faceCrop = (pixels, left, top) =>
    raw(pixels).extract({ left, top, width: 64, height: 56 }).resize(64 * ZOOM, 56 * ZOOM, { kernel: "nearest" }).png().toBuffer();
  const mockFace = (left, top) =>
    sharp(mockup).extract({ left, top, width: 192, height: 168 }).resize(64 * ZOOM, 56 * ZOOM, { kernel: "nearest" }).png().toBuffer();
  const w = 64 * ZOOM;
  const h = 56 * ZOOM;
  await sharp({ create: { width: w * 2 + gap, height: h * 2 + gap, channels: 4, background: FIELD } })
    .composite([
      { input: await mockFace(40 + 90, 255 + 30), left: 0, top: 0 },
      { input: await mockFace(797 + 90, 255 + 60), left: w + gap, top: 0 },
      { input: await faceCrop(pitcher, 30, 10), left: 0, top: h + gap },
      { input: await faceCrop(batter, 30, 20), left: w + gap, top: h + gap },
    ])
    .png()
    .toFile(join(output, "compare-face.png"));
}
// 등신 측정: 전체 높이 ÷ 머리 높이 (머리는 모자 위부터 턱까지, 배트는 빼고 잰다)
function ratio(pixels, chin) {
  const hasPixel = (y, from, to) => pixels.data.subarray(y * pixels.width + from, y * pixels.width + to).some(Boolean);
  const rows = Array.from({ length: pixels.height }, (_, y) => y);
  // 배트는 왼쪽에 있어서 머리 꼭대기는 오른쪽 칸에서 찾는다
  const top = rows.find((y) => hasPixel(y, 60, 90));
  const bottom = rows.findLast((y) => hasPixel(y, 0, pixels.width));
  return ((bottom - top + 1) / (chin - top + 1)).toFixed(2);
}
console.log(`투수 ${ratio(pitcher, 62)}등신, 타자 ${ratio(batter, 72)}등신`);

// 눈 종류 비교: 차분한 눈, 매서운 눈
{
  const ZOOM = 6;
  const w = 64 * ZOOM;
  const h = 56 * ZOOM;
  const face = (pixels, left, top) => raw(pixels).extract({ left, top, width: 64, height: 56 }).resize(w, h, { kernel: "nearest" }).png().toBuffer();
  await sharp({ create: { width: w * 2 + gap, height: h, channels: 4, background: FIELD } })
    .composite([
      { input: await face(pitcher, 30, 10), left: 0, top: 0 },
      { input: await face(drawPitcher(undefined, "sharp"), 30, 10), left: w + gap, top: 0 },
    ])
    .png()
    .toFile(join(output, "eyes.png"));
}
console.log("art/preview에 만들었습니다.");
