import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static"; // output: "export"에서는 빌드 때 파일로 만들어야 한다

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // 내 진행 상태를 보여 주는 화면과 개발용 점검 화면은 검색에 나올 이유가 없다
      disallow: ["/play", "/career", "/create", "/team", "/settings", "/auth", "/*-check"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
