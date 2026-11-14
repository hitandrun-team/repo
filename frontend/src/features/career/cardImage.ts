// 커리어 카드를 PNG 이미지로 만든다. 화면의 카드(CareerCard)와 같은 내용(lib/careerCard.ts의 careerCardData)을
// 캔버스에 직접 그린다. 화면을 캡처하는 방식이 아니라서 테마(다크)나 화면 크기와 상관없이 늘 같은 그림이 나온다.
// 브라우저에서만 돈다 (캔버스, 글꼴, 파일 저장)

import type { GameState } from "@/engine";
import { AVATAR_HEIGHT, AVATAR_WIDTH, createAvatarBuffers, drawAvatar, specOfPlayer } from "@/lib/character/avatar";
import { motionFor, poseAt } from "@/lib/character/poses";
import { CARD_TIER_LABELS, careerCardData, type CardTier, type CareerCardData } from "@/lib/careerCard";

// 이미지 크기. 화면 카드(360px)의 3배로 그려서 휴대폰에서도 또렷하다
const WIDTH = 1080;
const BORDER = 18;
const PADDING = 42;
const GAP = 30;
const AVATAR_SCALE = 8;
const EMBLEM = 60;

// 이미지는 늘 밝은 기록지 색으로 그린다 (globals.css의 라이트 팔레트와 같은 값)
const INK = {
  surface: "#fdfbf7",
  muted: "#efe9df",
  text: "#1f1b16",
  textMuted: "#5e554a",
  accentSoft: "#e4e8ef",
  accentStrong: "#182a47",
  subSoft: "#f2e7d3",
  subStrong: "#7a521f",
};

// 등급 테두리 (careerCard.module.css와 같은 색 흐름)
const TIER_COLORS: Record<CardTier, string[]> = {
  legend: ["#d4a017", "#a8742a", "#d4a017", "#7a521f"],
  allstar: ["#e3dcd0", "#8a8174", "#e3dcd0", "#8a8174"],
  veteran: ["#a8742a", "#7a521f"],
  pro: ["#23395d", "#182a47"],
};

type Fonts = { ui: string; title: string; logo: string };

// 화면이 쓰는 글꼴 이름을 CSS 변수에서 읽는다 (next/font가 만든 이름이라 코드에 적을 수 없다)
function fontFamilies(): Fonts {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => {
    const value = style.getPropertyValue(name).trim();
    return value ? `${value}, ${fallback}` : fallback;
  };
  const sans = '-apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  return { ui: read("--font-ui", sans), title: read("--font-display", `"AppleMyungjo", "Batang", serif`), logo: read("--font-logo", sans) };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    // 엠블럼 하나가 없어도 카드는 만든다
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

// 선수 그림(64×64 픽셀)을 작은 캔버스에 올린다. 큰 캔버스에는 이것을 정수 배로 키워 그린다
function avatarCanvas(game: GameState): HTMLCanvasElement {
  const spec = specOfPlayer(game.player);
  const frame = drawAvatar(createAvatarBuffers(), spec, poseAt(motionFor(spec.playerType, spec.gear), 0), { background: true });
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_WIDTH;
  canvas.height = AVATAR_HEIGHT;
  const pixels = new Uint8ClampedArray(frame.data.buffer as ArrayBuffer);
  canvas.getContext("2d")?.putImageData(new ImageData(pixels, frame.width, frame.height), 0, 0);
  return canvas;
}

// 가운데 정렬로 알약 모양 칸들을 그린다. 한 줄에 다 안 들어가면 줄을 바꾼다. 다 그린 뒤의 아래쪽 y를 돌려준다
function chips(ctx: CanvasRenderingContext2D, labels: string[], top: number, left: number, width: number): number {
  const height = 54;
  const gap = 12;
  const widths = labels.map((label) => ctx.measureText(label).width + 48);
  const rows: number[][] = [[]];
  let rowWidth = 0;
  widths.forEach((chip, index) => {
    const row = rows[rows.length - 1];
    if (row.length > 0 && rowWidth + gap + chip > width) {
      rows.push([index]);
      rowWidth = chip;
    } else {
      row.push(index);
      rowWidth += (row.length > 1 ? gap : 0) + chip;
    }
  });
  rows.forEach((row, line) => {
    const total = row.reduce((sum, index) => sum + widths[index], 0) + gap * (row.length - 1);
    let x = left + (width - total) / 2;
    const y = top + line * (height + gap);
    for (const index of row) {
      ctx.fillStyle = INK.accentSoft;
      roundRect(ctx, x, y, widths[index], height, height / 2);
      ctx.fill();
      ctx.fillStyle = INK.accentStrong;
      ctx.fillText(labels[index], x + widths[index] / 2, y + height / 2 + 2);
      x += widths[index] + gap;
    }
  });
  return top + rows.length * height + (rows.length - 1) * gap;
}

function draw(ctx: CanvasRenderingContext2D, data: CareerCardData, fonts: Fonts, avatar: HTMLCanvasElement, emblems: (HTMLImageElement | null)[]): number {
  const left = BORDER + PADDING;
  const inner = WIDTH - left * 2;
  const center = WIDTH / 2;
  let y = BORDER + PADDING;
  ctx.textBaseline = "middle";

  // 맨 위: 등급과 뛴 해
  ctx.font = `600 36px ${fonts.ui}`;
  const tier = CARD_TIER_LABELS[data.tier];
  const tierWidth = ctx.measureText(tier).width + 60;
  ctx.fillStyle = INK.subSoft;
  roundRect(ctx, left, y, tierWidth, 60, 30);
  ctx.fill();
  ctx.fillStyle = INK.subStrong;
  ctx.textAlign = "center";
  ctx.fillText(tier, left + tierWidth / 2, y + 32);
  ctx.font = `400 36px ${fonts.ui}`;
  ctx.fillStyle = INK.textMuted;
  ctx.textAlign = "right";
  ctx.fillText(data.years, left + inner, y + 32);
  y += 60 + GAP;

  // 선수 그림: 픽셀이 뭉개지지 않게 정수 배로 키운다
  const size = AVATAR_WIDTH * AVATAR_SCALE;
  ctx.fillStyle = INK.muted;
  roundRect(ctx, left, y, inner, size, 30);
  ctx.fill();
  ctx.save();
  roundRect(ctx, left, y, inner, size, 30);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(avatar, center - size / 2, y, size, size);
  ctx.restore();
  y += size + GAP;

  // 이름과 포지션
  ctx.textAlign = "center";
  ctx.fillStyle = INK.text;
  ctx.font = `600 72px ${fonts.title}`;
  ctx.fillText(data.name, center, y + 40);
  y += 80 + 12;
  ctx.fillStyle = INK.textMuted;
  ctx.font = `400 36px ${fonts.ui}`;
  ctx.fillText(data.role, center, y + 22);
  y += 44 + GAP;

  // 뛴 구단 엠블럼
  const shown = emblems.filter((image): image is HTMLImageElement => image !== null);
  if (shown.length > 0) {
    const gap = 18;
    let x = center - (shown.length * EMBLEM + (shown.length - 1) * gap) / 2;
    ctx.imageSmoothingEnabled = false;
    for (const image of shown) {
      ctx.drawImage(image, x, y, EMBLEM, EMBLEM);
      x += EMBLEM + gap;
    }
    y += EMBLEM + GAP;
  }

  // 통산 기록 6칸 (3 × 2)
  const tileGap = 18;
  const tileWidth = (inner - tileGap * 2) / 3;
  const tileHeight = 126;
  data.stats.forEach(([label, value], index) => {
    const x = left + (index % 3) * (tileWidth + tileGap);
    const top = y + Math.floor(index / 3) * (tileHeight + tileGap);
    ctx.fillStyle = INK.muted;
    roundRect(ctx, x, top, tileWidth, tileHeight, 24);
    ctx.fill();
    ctx.fillStyle = INK.textMuted;
    ctx.font = `400 30px ${fonts.ui}`;
    ctx.fillText(label, x + tileWidth / 2, top + 38);
    ctx.fillStyle = INK.text;
    ctx.font = `600 50px ${fonts.ui}`;
    ctx.fillText(value, x + tileWidth / 2, top + 86);
  });
  y += Math.ceil(data.stats.length / 3) * (tileHeight + tileGap) - tileGap + GAP;

  // 시즌 수, 최고 OVR, 우승, 수상
  ctx.font = `600 34px ${fonts.ui}`;
  y = chips(ctx, data.badges, y, left, inner) + GAP;

  if (data.headline) {
    ctx.fillStyle = INK.subStrong;
    ctx.font = `600 36px ${fonts.ui}`;
    // 리그명이 붙은 긴 수상명을 눌러 줄이지 않고, 화면과 같은 수상 단위로 줄을 바꾼다.
    let line = "";
    for (const award of data.headline.split(" · ")) {
      const next = line ? `${line} · ${award}` : award;
      if (line && ctx.measureText(next).width > inner) {
        ctx.fillText(line, center, y + 22, inner);
        y += 44;
        line = award;
      } else line = next;
    }
    if (line) { ctx.fillText(line, center, y + 22, inner); y += 44; }
    y += 18;
  }
  ctx.fillStyle = INK.textMuted;
  ctx.font = `400 34px ${fonts.ui}`;
  ctx.fillText(data.earnings, center, y + 20, inner);
  y += 40 + GAP;
  if (data.after) {
    ctx.fillText(data.after, center, y + 20, inner);
    y += 40 + GAP;
  }

  // 맨 아래: 게임 이름
  ctx.fillStyle = INK.text;
  ctx.font = `400 40px ${fonts.logo}`;
  ctx.fillText("히트앤런", center, y + 24);
  y += 48;

  return y + PADDING + BORDER;
}

export async function renderCardImage(game: GameState): Promise<Blob> {
  const data = careerCardData(game);
  if (!data) throw new Error("no career");
  const fonts = fontFamilies();
  // 한글 글꼴은 쓰는 글자 묶음만 그때그때 내려받는다. 카드에 쓸 글자를 미리 불러 둬야 캔버스에 제 글꼴로 그려진다
  const text = [data.name, data.role, data.years, data.headline ?? "", data.earnings, data.after ?? "", ...data.badges, ...data.stats.flat(), CARD_TIER_LABELS[data.tier]].join("");
  await Promise.all([
    document.fonts.load(`600 36px ${fonts.ui}`, text),
    document.fonts.load(`400 36px ${fonts.ui}`, text),
    document.fonts.load(`600 72px ${fonts.title}`, data.name),
    document.fonts.load(`400 40px ${fonts.logo}`, "히트앤런"),
  ]).catch(() => undefined);
  const emblems = await Promise.all(data.teams.map((code) => loadImage(`/teams/${code}.png`)));
  const avatar = avatarCanvas(game);

  // 내용 높이는 그려 봐야 알 수 있어서, 넉넉한 캔버스에 먼저 그린 뒤 쓴 만큼만 옮긴다
  const scratch = document.createElement("canvas");
  scratch.width = WIDTH;
  scratch.height = 2400;
  const scratchContext = scratch.getContext("2d");
  if (!scratchContext) throw new Error("no canvas");
  const height = draw(scratchContext, data, fonts, avatar, emblems);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  // 바깥 테두리(등급 색)와 안쪽 종이
  const gradient = ctx.createLinearGradient(0, 0, WIDTH, height);
  const stops = TIER_COLORS[data.tier];
  stops.forEach((color, index) => gradient.addColorStop(index / (stops.length - 1), color));
  ctx.fillStyle = gradient;
  roundRect(ctx, 0, 0, WIDTH, height, 54);
  ctx.fill();
  ctx.fillStyle = INK.surface;
  roundRect(ctx, BORDER, BORDER, WIDTH - BORDER * 2, height - BORDER * 2, 39);
  ctx.fill();
  ctx.drawImage(scratch, 0, 0);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/png");
  });
}

// 파일 이름에 쓸 수 없는 글자는 뺀다
function fileName(game: GameState): string {
  const name = game.player.name.replace(/[\\/:*?"<>|\s]+/g, "") || "선수";
  return `히트앤런-${name}-커리어카드.png`;
}

// 내려받기 폴더에 PNG로 저장한다
export async function downloadCardImage(game: GameState): Promise<void> {
  const url = URL.createObjectURL(await renderCardImage(game));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName(game);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function shareFile(blob: Blob, game: GameState): File {
  return new File([blob], fileName(game), { type: "image/png" });
}

// 휴대폰처럼 이미지 파일을 공유할 수 있는 기기인지. 공유 창에서 사진첩 저장이나 메신저로 보낼 수 있다
export function canShareCardImage(): boolean {
  if (typeof navigator === "undefined" || !navigator.canShare) return false;
  return navigator.canShare({ files: [new File([], "card.png", { type: "image/png" })] });
}

export async function shareCardImage(game: GameState): Promise<void> {
  const blob = await renderCardImage(game);
  await navigator.share({ files: [shareFile(blob, game)], title: `${game.player.name} 커리어 카드` });
}
