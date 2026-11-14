# 경기 진행 구장 장면

순위 위의 반복 삽화다. 타석별 판정 데이터가 없으므로 특정 타구를 실제 경기 결과로 표시하지 않는다. 엔진·세이브·경기 재생 간격은 그대로다.

- 배경: MIT [pixel-art-mcp](https://github.com/davidkim9/pixel-art-mcp)의 stdio MCP 도구로 256×112, 18색 구장을 작성·검증하고 PNG와 편집 가능한 Aseprite를 내보냈다. 이전 진로 배경과 같은 도구다.
- 측면 선수 배치와 필드 경계가 어긋나 보이지 않도록 파울라인·타석 테두리는 그리지 않는다.
- 선수: MIT [pixelfx](https://github.com/patch-gg/pixelfx)의 `lerpPose`로 기존 선수 자세를 보간해 15fps, 48장으로 내보냈다. 타격 접촉과 투구 릴리스 시간을 맞췄고 네 가지 투구폼을 보존한다. 얼굴·옷을 다시 붙이지 않고 게임의 전체 아바타를 사용한다.
- 공과 접촉 효과: pixelfx Painter로 제작한 16px 시트다.
- 런타임: 생성된 JSON·PNG만 사용한다. 새 패키지나 MCP 설정은 설치하지 않는다. 빠르게·건너뛰기·동작 줄이기·숨긴 탭·팝업 종료에 대응한다.

`frontend`에서 기존에 빌드한 두 저장소를 넘겨 재생성한다. 정확한 소스 커밋과 MCP 검증 결과는 `report.json`에 있다.

```bash
node art/render-match.mjs /path/to/pixel-art-mcp /path/to/pixelfx
```
