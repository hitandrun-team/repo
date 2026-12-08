import { describe, expect, it } from "vitest";
import { displayName } from "@/lib/displayName";

describe("displayName", () => {
  it("뒤의 _숫자6자리만 지운다", () => {
    expect(displayName("김수현_749284")).toBe("김수현");
    expect(displayName("SH K_915629")).toBe("SH K");
  });
  it("숫자 꼬리가 없거나 6자리가 아니면 그대로 둔다", () => {
    expect(displayName("김수현")).toBe("김수현");
    expect(displayName("fan_123")).toBe("fan_123");
  });
});
