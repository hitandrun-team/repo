import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 서버 없이 HTML·JS 파일만 만들어(out 폴더) 무료 정적 호스팅에 올린다 (FE.md 2장)
  output: "export",
};

export default nextConfig;
