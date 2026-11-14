# 은퇴 후 진로 배경 제작

[`davidkim9/pixel-art-mcp`](https://github.com/davidkim9/pixel-art-mcp) 0.2.0, MIT 라이선스,
기준 커밋 `b99835bb76041c2364933a6ab7724f0c90f44fd0`를 로컬 stdio MCP로 실제 실행한다.
프로젝트의 런타임 패키지나 전역 MCP 설정에는 추가하지 않는다.

```bash
git clone https://github.com/davidkim9/pixel-art-mcp /tmp/pixel-art-mcp
cd /tmp/pixel-art-mcp
git checkout b99835bb76041c2364933a6ab7724f0c90f44fd0
npm ci --ignore-scripts
npm run build
```

`frontend` 폴더에서:

```bash
node art/render-post-career-mcp.mjs /tmp/pixel-art-mcp
```

- 원화는 `art/post-career-designs.mjs`의 160×96 정수 격자와 장면별 24색 팔레트다.
- MCP의 `load_palette` → `create_document` → `add_layer` → `draw_grid`로 원경·공간/소품·전경을 각각 작성한다.
- `validate_document`로 색 범위·투명도를 검사하고 `render_preview`로 검토 이미지를 만든다.
- `export_aseprite`는 이 폴더에 3개 레이어가 보존된 편집 원본을 남긴다.
- `export_png`는 `public/fx/ceremonies/backdrops`와 `foregrounds`에 게임용 이미지를 쓴다.
- 배경은 기존 38장 시트로 포장하고, 전경은 인물 위에 합성한다. 인물 위치는 `src/content/ceremonyScenes.json`에 내보낸다.
- MCP 실행 결과와 검증은 `mcp-report.json`에 기록한다. 고립 픽셀 경고는 창문 조명·공 실밥·그물·나뭇잎 등 의도한 작은 묘사도 포함하므로 미리보기로 검토한다.

게임 UI의 종이/잉크 토큰은 유지한다. 삽화는 공간의 시간대와 재질을 구별할 수 있도록 색을 쓴다.
이 도구가 그림을 자동으로 구상하는 것은 아니며, 장면 구도·원화는 프로젝트에서 작성한다.
