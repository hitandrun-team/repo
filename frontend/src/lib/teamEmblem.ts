import { teamEmblemSchema } from "@/storage/myTeam";

// 원본 사진을 저장하지 않고 중앙을 정사각형으로 잘라 작은 PNG만 보관한다.
export async function prepareTeamEmblem(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("PNG·JPG·WebP 사진을 골라 주세요.");
  if (file.size > 5 * 1024 * 1024) throw new Error("사진은 5MB 이하로 골라 주세요.");
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error("사진을 읽지 못했어요. 다른 파일을 골라 주세요."); });
  try {
    const canvas = document.createElement("canvas"); canvas.width = 128; canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("이 브라우저에서 사진을 처리하지 못했어요.");
    const side = Math.min(bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 128, 128);
    const result = teamEmblemSchema.safeParse(canvas.toDataURL("image/png"));
    if (!result.success) throw new Error("사진을 저장할 수 있는 크기로 바꾸지 못했어요.");
    return result.data;
  } finally { bitmap.close(); }
}
