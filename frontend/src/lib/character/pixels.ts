// 작은 픽셀 버퍼와 그리기 도구. 캔버스 없이 동작해서 서버 렌더링과 테스트에서도 안전하다.

// unit은 좌표 몇 칸이 한 픽셀인지다. 그리기 도구는 좌표를 칸으로 받아서 픽셀로 바꾼다
export type Pixels = { width: number; height: number; unit: number; data: Uint32Array };

export type Point = readonly [number, number];

export function createPixels(width: number, height: number, unit = 1): Pixels {
  return { width, height, unit, data: new Uint32Array(width * height) };
}

// "#rrggbb"를 버퍼에 넣을 숫자로 바꾼다. ImageData가 읽는 순서(RGBA)에 맞춘다
export function color(hex: string): number {
  const value = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((value & 0xff) << 16) | (value & 0xff00) | (value >> 16)) >>> 0;
}

// 픽셀 자리에 바로 찍는다
export function plot(p: Pixels, px: number, py: number, c: number): void {
  if (px < 0 || py < 0 || px >= p.width || py >= p.height) return;
  p.data[py * p.width + px] = c;
}

export function put(p: Pixels, x: number, y: number, c: number): void {
  plot(p, Math.floor(x / p.unit), Math.floor(y / p.unit), c);
}

// 아무리 얇아도 한 픽셀은 차지한다
export function rect(p: Pixels, x: number, y: number, w: number, h: number, c: number): void {
  const left = Math.floor(x / p.unit);
  const top = Math.floor(y / p.unit);
  const right = Math.max(left + 1, Math.round((x + w) / p.unit));
  const bottom = Math.max(top + 1, Math.round((y + h) / p.unit));
  for (let py = top; py < bottom; py++) for (let px = left; px < right; px++) plot(p, px, py, c);
}

export function ellipse(p: Pixels, cx: number, cy: number, rx: number, ry: number, c: number): void {
  const x0 = cx / p.unit;
  const y0 = cy / p.unit;
  const a = Math.max(rx / p.unit, 0.5);
  const b = Math.max(ry / p.unit, 0.5);
  for (let y = Math.floor(y0 - b); y <= y0 + b; y++) {
    for (let x = Math.floor(x0 - a); x <= x0 + a; x++) {
      const dx = (x + 0.5 - x0) / a;
      const dy = (y + 0.5 - y0) / b;
      if (dx * dx + dy * dy <= 1) plot(p, x, y, c);
    }
  }
}

export function disc(p: Pixels, cx: number, cy: number, r: number, c: number): void {
  ellipse(p, cx, cy, r, r, c);
}

// 양 끝 두께가 다를 수 있는 둥근 막대
export function capsule(p: Pixels, a: Point, b: Point, r0: number, c: number, r1 = r0): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    disc(p, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, r0 + (r1 - r0) * t, c);
  }
}

export function line(p: Pixels, a: Point, b: Point, c: number): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / p.unit));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    put(p, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, c);
  }
}

export function poly(p: Pixels, points: readonly Point[], c: number): void {
  const cells = points.map(([x, y]): Point => [x / p.unit, y / p.unit]);
  const ys = cells.map((point) => point[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
    for (let x = 0; x < p.width; x++) {
      let inside = false;
      for (let i = 0, j = cells.length - 1; i < cells.length; j = i++) {
        const [xi, yi] = cells[i];
        const [xj, yj] = cells[j];
        if (yi > y + 0.5 !== yj > y + 0.5 && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) plot(p, x, y, c);
    }
  }
}

// src를 dst에 올리면서 둘레에 1픽셀 외곽선을 두른다. 몸의 부위마다 불러서 스티커처럼 겹친다
export function stamp(dst: Pixels, src: Pixels, ink: number): void {
  const { width, height, data } = src;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (data[i]) continue;
      const touches =
        (x > 0 && data[i - 1]) ||
        (x < width - 1 && data[i + 1]) ||
        (y > 0 && data[i - width]) ||
        (y < height - 1 && data[i + width]);
      if (touches) dst.data[i] = ink;
    }
  }
  for (let i = 0; i < data.length; i++) if (data[i]) dst.data[i] = data[i];
}

// 투명한 칸은 건너뛰고 올린다. flip이면 좌우를 뒤집는다
export function overlay(dst: Pixels, src: Pixels, flip: boolean): void {
  const { width, height, data } = src;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = data[y * width + x];
      if (c) dst.data[y * width + (flip ? width - 1 - x : x)] = c;
    }
  }
}

const DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001", "111100111001111", "111100111101111", "111001010010010", "111101111101111", "111101111001111"];

// 3×5 숫자. (x, y)는 픽셀 자리다. 좌우를 뒤집은 뒤에 그려서 글자가 거꾸로 되지 않게 한다
export function digits(p: Pixels, x: number, y: number, text: string, c: number): void {
  [...text].forEach((digit, index) => {
    const bits = DIGITS[Number(digit)];
    for (let i = 0; i < 15; i++) if (bits[i] === "1") plot(p, x + index * 4 + (i % 3), y + Math.floor(i / 3), c);
  });
}
