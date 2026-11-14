import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import stages from "@/content/ceremonyScenes.json";
import { POST_CAREER_PATHS } from "@/content/postCareer";

function pngSize(path: string) {
  const bytes = readFileSync(path);
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

describe("진로 장면 MCP 내보내기", () => {
  it("9개 진로 모두 원경·전경·재생 시트와 편집 원본이 있다", () => {
    expect(Object.keys(stages).sort()).toEqual([...POST_CAREER_PATHS].sort());
    for (const code of POST_CAREER_PATHS) {
      expect(pngSize(`public/fx/ceremonies/${code}.png`)).toEqual([1280, 480]);
      expect(pngSize(`public/fx/ceremonies/backdrops/${code}.png`)).toEqual([160, 96]);
      expect(pngSize(`public/fx/ceremonies/foregrounds/${code}.png`)).toEqual([160, 96]);
      expect(readFileSync(`art/ceremonies/${code}.aseprite`).length).toBeGreaterThan(128);
      expect(stages[code].actorX).toBeGreaterThanOrEqual(24);
      expect(stages[code].actorX).toBeLessThanOrEqual(136);
    }
  });

  it("MCP의 모든 장면 검사가 팔레트·투명도 오류 없이 통과했다", () => {
    const report = JSON.parse(readFileSync("art/ceremonies/mcp-report.json", "utf8"));
    expect(report.scenes).toHaveLength(9);
    expect(report.toolCalls).toBeGreaterThan(100);
    for (const scene of report.scenes) {
      expect(scene.errors).toEqual([]);
      expect(scene.layers).toEqual(["distant", "room-and-props", "foreground"]);
    }
  });
});
