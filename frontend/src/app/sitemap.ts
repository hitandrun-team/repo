import type { MetadataRoute } from "next";
import { NEWS } from "@/content/news";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

// 누구에게나 같은 내용이 보이는 화면만 올린다
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/guide", "/news", ...NEWS.map((item) => `/news/${item.slug}`), "/rankings"].map((path) => ({ url: `${SITE_URL}${path}` }));
}
