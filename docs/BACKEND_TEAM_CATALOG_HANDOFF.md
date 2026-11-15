# 백엔드 전달: 신규 구단·학교 코드와 리그 편성

> 작성: 2026-11-15 · 프론트 브랜치 `codex/military-service` · 엔진 0.32.0 · 세이브 v21
> 프론트에 구현된 데이터와 백엔드 반영 요청을 정리한 문서다. 이 문서를 만들면서 백엔드 코드·DB·시드 데이터를 변경하거나 실행하지 않았다.

## 1. 먼저 확인할 내용

이번에 추가한 구단은 **한국 퓨처스 전용 2팀, 일본 2군 전용 2팀**이다. 일본 고교 49개도 국가별 선수 생성에 추가했다. 기존 한국 고교 12개까지 포함하면 프론트가 인식하는 학교는 61개다.

현재 `backend/scripts/seed.py`의 `TEAMS`에는 일반 프로 구단 42개만 있다. 프론트 전체 카탈로그와 대조하면 아래 **65개 코드가 시드 목록에 없다**. 이는 저장소의 시드 파일 비교 결과이며, 모든 배포 DB의 삽입 상태를 확인한 것은 아니다.

| 구분 | 프론트 개수 | 현재 백엔드 시드에 없는 개수 |
| --- | ---: | ---: |
| 일반 프로: KBO 10 / CPBL 6 / NPB 12 / MLB 14 | 42 | 0 |
| 한국 퓨처스 전용 구단 | 2 | 2 |
| 일본 2군 전용 구단 | 2 | 2 |
| 한국 고교: 기존 프론트 데이터 | 12 | 12 |
| 일본 고교: 이번 추가 | 49 | 49 |
| 합계 | 107 | 65 |

**팀 식별자는 표시명이 아닌 `code`를 기준으로 맞춰 주세요.** 아래 이름은 게임에서 사용하는 이름이다. 실구단의 정식 명칭으로 바꾸거나 별도 영문 코드를 만들지 않는다.

## 2. 신규 구단 4개

| code | name | league | 참가 등급 | 소속 조 | 일반 드래프트·FA·트레이드 후보 |
| --- | --- | --- | --- | --- | --- |
| `sangmu_phoenix` | 상무 피닉스 야구단 | `KBO` | `futures` | `north` · 북부리그 | 제외: 한국 선수의 상무 복무로만 입단 |
| `ulsan_whales` | 울산 웨일즈 | `KBO` | `futures` | `south` · 남부리그 | 제외: 퓨처스 순위표 참가 |
| `niigata_albirex` | 니가타 알비렉스 | `NPB` | `futures` | `farm_east` · 동부지구 | 제외: 일본 2군 순위표 참가 |
| `shizuoka_hayate` | 시즈오카 하야테 | `NPB` | `futures` | `farm_central` · 중부지구 | 제외: 일본 2군 순위표 참가 |

- `KBO_FUTURES`, `NPB_FARM` 같은 새 league 값은 사용하지 않는다. **리그와 등급을 분리**하며 일본 2군도 내부 등급은 `futures`다.
- 위 4팀을 등록해도 일반 프로 후보는 42개로 유지한다. `teams` 전체 조회 결과를 그대로 드래프트·FA 후보로 사용하면 학교와 전용 구단이 섞이므로 참가 자격을 따로 걸러야 한다.
- 구단별 전용 픽셀 엠블럼이 있다. 프론트 자산 경로는 `/teams/{code}.png`다. 이는 프론트가 제공하는 경로이며 백엔드가 같은 경로를 제공한다는 뜻은 아니다. `emblem`에 저장할 URL은 자산 제공 위치에 맞춰 결정한다.

## 3. 한국 퓨처스 편성: 북부 6팀 / 남부 6팀

기존 10개 모구단의 1군과 퓨처스는 **같은 code를 재사용**한다. `seoul_twins_futures` 같은 별도 코드를 만들지 않는다. 같은 구단의 기록은 `level`로 구분한다.

| 조 | code | 퓨처스 화면 표시명 | 카탈로그 기준 이름 |
| --- | --- | --- | --- |
| `north` | `daejeon_eagles` | 대전 이글스 퓨처스 | 대전 이글스 |
| `north` | `jamsil_bears` | 잠실 베어스 퓨처스 | 잠실 베어스 |
| `north` | `seoul_twins` | 서울 트윈스 퓨처스 | 서울 트윈스 |
| `north` | `incheon_landers` | 인천 랜더스 퓨처스 | 인천 랜더스 |
| `north` | `gocheok_heroes` | 고양 히어로즈 퓨처스 | 고척 히어로즈 |
| `north` | `sangmu_phoenix` | 상무 피닉스 야구단 | 상무 피닉스 야구단 |
| `south` | `daegu_lions` | 대구 라이온즈 퓨처스 | 대구 라이온즈 |
| `south` | `busan_giants` | 부산 자이언츠 퓨처스 | 부산 자이언츠 |
| `south` | `suwon_wiz` | 수원 위즈 퓨처스 | 수원 위즈 |
| `south` | `gwangju_tigers` | 광주 타이거즈 퓨처스 | 광주 타이거즈 |
| `south` | `changwon_dinos` | 창원 다이노스 C팀 | 창원 다이노스 |
| `south` | `ulsan_whales` | 울산 웨일즈 | 울산 웨일즈 |

고척 히어로즈의 퓨처스 표시명은 **고양 히어로즈 퓨처스**, 창원 다이노스는 **창원 다이노스 C팀**이다. 표시명 차이로 새 구단을 삽입하거나 모구단의 기준 이름을 덮어쓰지 않는다. 1군 이름에는 `1군`을 붙이지 않는다.

상무는 한국 미필 선수의 병역 경로이며 2시즌 뒤 원소속 구단으로 돌아간다. 서버가 상무 이동을 일반 FA로 처리하거나 원소속 계약·이전 기록을 삭제하지 않도록 한다. 세부 규칙은 [병역 설계](MILITARY_029.md), [후속 흐름](REFINEMENT_030.md)을 참고한다.

## 4. 일본 편성: 1군 12팀 / 2군 14팀

기존 일본 12개 구단은 이름·코드를 유지하며 1군 소속 조만 나뉜다.

| 1군 소속 조 | code | name |
| --- | --- | --- |
| `CL` | `tokyo_giants` | 도쿄 자이언츠 |
| `CL` | `osaka_tigers` | 오사카 타이거스 |
| `CL` | `nagoya_dragons` | 나고야 드래곤즈 |
| `CL` | `yokohama_baystars` | 요코하마 베이스타즈 |
| `CL` | `hiroshima_carp` | 히로시마 카프 |
| `CL` | `jingu_swallows` | 진구 스왈로즈 |
| `PL` | `fukuoka_hawks` | 후쿠오카 호크스 |
| `PL` | `sapporo_fighters` | 삿포로 파이터즈 |
| `PL` | `sendai_eagles` | 센다이 이글스 |
| `PL` | `kobe_buffaloes` | 고베 버팔로스 |
| `PL` | `chiba_marines` | 지바 마린스 |
| `PL` | `saitama_lions` | 사이타마 라이온즈 |

| 2군 소속 조 | 참가 코드 | 팀 수 |
| --- | --- | ---: |
| `farm_east` | `sendai_eagles`, `niigata_albirex`, `chiba_marines`, `jingu_swallows`, `sapporo_fighters` | 5 |
| `farm_central` | `yokohama_baystars`, `tokyo_giants`, `saitama_lions`, `shizuoka_hayate`, `nagoya_dragons` | 5 |
| `farm_west` | `osaka_tigers`, `kobe_buffaloes`, `hiroshima_carp`, `fukuoka_hawks` | 4 |

- 1군 `CL`/`PL`과 2군 `farm_east`/`farm_central`/`farm_west`는 서로 다른 구분이다. 1군 조만 보고 2군 편성을 추정하면 안 된다.
- 모구단 12개는 1군과 2군에서 동일 code를 사용한다. 니가타·시즈오카만 2군 전용 신규 code다.
- 일본 2군의 모구단 표시는 `{기준 이름} 2군`이다. 전용 2팀은 위 표의 이름을 그대로 표시한다.
- 현재 게임 일정은 144경기 모형이다. 이 전달 문서 때문에 서버가 실제 리그 일정·경기 수를 새로 계산할 필요는 없다.

## 5. 일본 고교 49개: 신규 학교 카탈로그

모두 `league = HIGH_SCHOOL`이다. 국가별 선택에 쓰는 국가 코드는 `JP`이며 프론트에서는 학교 코드 목록으로 국가를 판별한다. 아래 원명·지역은 프론트 콘텐츠를 그대로 옮겼다. 목록의 기준 연도는 **2026년 여름 고시엔**이며 게임 내 모든 시즌의 실제 출전 명단을 의미하지 않는다.

| code | name | 원명 | 지역 |
| --- | --- | --- | --- |
| `jp_shirakaba_gakuen_hs` | 시라카바가쿠엔고 | 白樺学園 | 북홋카이도 |
| `jp_sapporo_nichidai_hs` | 삿포로니치다이고 | 札幌日大 | 남홋카이도 |
| `jp_aomori_yamada_hs` | 아오모리야마다고 | 青森山田 | 아오모리 |
| `jp_hanamaki_higashi_hs` | 하나마키히가시고 | 花巻東 | 이와테 |
| `jp_yokote_hs` | 요코테고 | 横手 | 아키타 |
| `jp_tsuruoka_higashi_hs` | 쓰루오카히가시고 | 鶴岡東 | 야마가타 |
| `jp_sendai_ikuei_hs` | 센다이이쿠에이고 | 仙台育英 | 미야기 |
| `jp_higashinippon_shohei_hs` | 히가시니혼다이쇼헤이고 | 東日大昌平 | 후쿠시마 |
| `jp_kasumigaura_hs` | 가스미가우라고 | 霞ケ浦 | 이바라키 |
| `jp_sano_nichidai_hs` | 사노니치다이고 | 佐野日大 | 도치기 |
| `jp_kendai_takasaki_hs` | 겐다이타카사키고 | 健大高崎 | 군마 |
| `jp_hanasaki_tokuharu_hs` | 하나사키토쿠하루고 | 花咲徳栄 | 사이타마 |
| `jp_tokai_kofu_hs` | 도카이다이코후고 | 東海大甲府 | 야마나시 |
| `jp_takudai_koryo_hs` | 다쿠다이코료고 | 拓大紅陵 | 지바 |
| `jp_kanto_daiichi_hs` | 간토다이이치고 | 関東第一 | 동도쿄 |
| `jp_hachioji_jissen_hs` | 하치오지짓센고 | 八王子実践 | 서도쿄 |
| `jp_yokohama_hs` | 요코하마고 | 横浜 | 가나가와 |
| `jp_matsusho_gakuen_hs` | 마쓰쇼가쿠엔고 | 松商学園 | 나가노 |
| `jp_nihon_bunri_hs` | 니혼분리고 | 日本文理 | 니가타 |
| `jp_takaoka_shogyo_hs` | 다카오카상고 | 高岡商 | 도야마 |
| `jp_yugakukan_hs` | 유가쿠칸고 | 遊学館 | 이시카와 |
| `jp_tsuruga_kehi_hs` | 쓰루가케히고 | 敦賀気比 | 후쿠이 |
| `jp_seirei_christopher_hs` | 세이레이크리스토퍼고 | 聖隷クリストファー | 시즈오카 |
| `jp_kyoei_hs` | 교에이고 | 享栄 | 아이치 |
| `jp_chukyo_hs` | 주쿄고 | 中京 | 기후 |
| `jp_mie_hs` | 미에고 | 三重 | 미에 |
| `jp_hachiman_shogyo_hs` | 하치만상고 | 八幡商 | 시가 |
| `jp_ritsumeikan_uji_hs` | 리쓰메이칸우지고 | 立命館宇治 | 교토 |
| `jp_tenri_hs` | 덴리고 | 天理 | 나라 |
| `jp_chiben_wakayama_hs` | 지벤와카야마고 | 智辯和歌山 | 와카야마 |
| `jp_riseisha_hs` | 리세이샤고 | 履正社 | 오사카 |
| `jp_yashiro_hs` | 야시로고 | 社 | 효고 |
| `jp_okayama_gakugeikan_hs` | 오카야마가쿠게이칸고 | 岡山学芸館 | 오카야마 |
| `jp_tottori_johoku_hs` | 돗토리조호쿠고 | 鳥取城北 | 돗토리 |
| `jp_fukuyama_hs` | 후쿠야마고 | 福山 | 히로시마 |
| `jp_rissho_shonan_hs` | 릿쇼다이쇼난고 | 立正大淞南 | 시마네 |
| `jp_takagawa_gakuen_hs` | 다카가와가쿠엔고 | 高川学園 | 야마구치 |
| `jp_eimei_hs` | 에이메이고 | 英明 | 가가와 |
| `jp_nitta_hs` | 닛타고 | 新田 | 에히메 |
| `jp_naruto_uzushio_hs` | 나루토우즈시오고 | 鳴門渦潮 | 도쿠시마 |
| `jp_meitoku_gijuku_hs` | 메이토쿠기주쿠고 | 明徳義塾 | 고치 |
| `jp_tochiku_hs` | 도치쿠고 | 東筑 | 후쿠오카 |
| `jp_saga_shogyo_hs` | 사가상고 | 佐賀商 | 사가 |
| `jp_nagasaki_nichidai_hs` | 나가사키니치다이고 | 長崎日大 | 나가사키 |
| `jp_ariake_hs` | 아리아케고 | 有明 | 구마모토 |
| `jp_oita_shogyo_hs` | 오이타상고 | 大分商 | 오이타 |
| `jp_nichinan_gakuen_hs` | 니치난가쿠엔고 | 日南学園 | 미야자키 |
| `jp_kamimura_gakuen_hs` | 가미무라가쿠엔고 | 神村学園 | 가고시마 |
| `jp_okinawa_shogaku_hs` | 오키나와쇼가쿠고 | 沖縄尚学 | 오키나와 |

선수 생성은 일본 선택 시 위 49교만 보여 주며, 일본 고교 대회 → 일본 12개 구단 드래프트 → 일본 프로로 이어진다. 한국 고교와 일본 고교를 하나의 드래프트 풀로 섞지 않는다. 국가·원명·지역·기준 연도는 현재 백엔드 `Team` 모델에 없는 메타데이터이므로, 서버에서도 필요하면 별도 확장을 협의한다.

## 6. 한국 고교 12개: 기존 코드도 함께 보존

아래는 이번에 새로 만든 학교가 아니라 기존 프론트 데이터다. 현재 백엔드 공통 시드에는 없어 호환 확인용으로 함께 전달한다. 모두 `league = HIGH_SCHOOL`, 국가 `KR`이다.

| code | name |
| --- | --- |
| `duksu_hs` | 덕수고 |
| `jangchung_hs` | 장충고 |
| `hwimoon_hs` | 휘문고 |
| `chungam_hs` | 충암고 |
| `yusin_hs` | 유신고 |
| `bukil_hs` | 북일고 |
| `gwangju_il_hs` | 광주일고 |
| `dongsung_hs` | 동성고 |
| `kyungnam_hs` | 경남고 |
| `busan_hs` | 부산고 |
| `daegu_hs` | 대구고 |
| `gangneung_hs` | 강릉고 |

## 7. 서버에 요청하는 반영 범위

### 카탈로그와 코드 매핑

- 구단 4개를 `code` 기준으로 시드에 반영하고, 학교를 `teams`에 보관하는 현재 설계에 맞춰 학교 61개도 등록·허용한다. 학교를 별도 테이블로 분리한다면 프론트의 기존 school code를 그대로 유지하는 매핑이 필요하다.
- 기존 numeric `teams.id`와 연결된 시즌·계약 FK는 보존한다. 전체 삭제 후 재삽입 대신 기존 행 확인과 code 기준 갱신/추가를 사용한다.
- 오래된 KBO 시드의 실구단 이름과 현재 게임 이름이 다를 수 있다. 이름 문자열만으로 새 팀 여부를 판단하지 않는다. 특히 code 추가 마이그레이션이 기존 행에 `id::text`를 넣은 상태라면, 해당 행을 올바른 게임 code로 매핑하지 않고 신규 삽입할 때 같은 구단이 중복될 수 있다.
- `backend/scripts/seed.py`는 code 기반 공통 시드지만 현재 42개만 담고 있다. `backend/scripts/seed_teams.py`는 code 없이 예전 KBO 이름으로 삽입하는 별도 스크립트여서 현재 모델과 함께 쓸지 정리가 필요하다. 이 문서에서는 어느 스크립트도 실행하지 않았다.
- 현재 `GET /api/v1/teams` 응답 스키마는 `code`를 내보내지 않는다. API 목록으로 프론트와 매핑할 계획이면 `code` 노출을 요청한다. 구분용 `country`, `kind`, 참가 등급·소속 조 같은 추가 필드는 현재 제공되는 API로 가정하지 않는다.

### 세이브와 개별 시즌 기록

- 전체 세이브 v21의 `createdWith.school`, `state.player.school`, 고교 진행 정보의 `school`과 상대 학교, `teamCode`, 순위표 각 행의 `teamCode`, `military.returnTeam` 등에서 위 코드를 보존한다. 새 코드를 알 수 없다는 이유로 기존 한국 코드나 기본 구단으로 치환하지 않는다.
- 한국 퓨처스 순위표는 12개 코드, 일본 1군은 12개, 일본 2군은 14개 코드가 올 수 있다. 저장되는 `group`은 일본의 `CL`/`PL`/`farm_east`/`farm_central`/`farm_west`다. 한국 `north`/`south`는 현재 콘텐츠의 코드별 편성으로 계산하며 순위표의 `group` 필드에 저장하지 않는다. 구형 세이브에는 일본 group도 없을 수 있어 과거 기록을 임의로 새 편성으로 덮어쓰지 않는다.
- 현재 프론트의 `POST /api/v1/careers`에는 별도 `school`·`nationality` 필드를 추가하지 않았다. 이 값은 전체 세이브 snapshot에 있다. 학교 61개를 등록한다는 이유로 기존 생성 요청이 새 필수 필드를 이미 보낸다고 가정하면 안 된다.
- `POST /api/v1/seasons/records`는 `team_code`를 보내고 서버의 `get_by_code`로 `teams.id`를 찾는다. 부모 구단 코드 재사용과 `level` 구분을 유지한다. 등록되지 않은 code는 현재 서버에서 `TEAM_NOT_FOUND`가 된다.
- 현재 프론트는 `service`가 있는 현역/상무 시즌을 개별 시즌 기록 API 제출에서 제외하고 전체 snapshot에 보존한다. 상무 시즌 통계를 정규화해 저장하려면 복무 구분과 연봉·계약 처리까지 별도 협의가 필요하다. 시드 등록만으로 개별 상무 시즌 제출이 시작되지는 않는다.
- 대한민국 대표팀은 이번 신규 구단 code에 포함하지 않았다. 국가대표 대회는 `season.national`/완료 시즌 대표팀 기록에 보관하며 프로 구단의 계약·팀 코드를 바꾸지 않는다.

## 8. 적용 순서와 확인 항목

1. 담당 환경의 DB migration revision을 확인한다. 2026-11-15 로컬 점검에서는 revision이 `b1c2d3e4f5a6`였고 `teams.code`가 없어 구단 조회가500이었다. 이후 스키마 반영과 시드 반영은 별개 작업이다. 담당자가 환경에 맞춰 처리한다.
2. 기존 팀 ID/FK와 코드 매핑을 확인한 뒤 누락된 구단·학교를 중복 없이 반영한다. 위 전용 구단·학교가 일반 프로/FA 후보에 섞이지 않는지도 확인한다.
3. 등록 후 동일 code 중복0개, 일반 프로42개, 전용 구단4개, 학교61개인지 카탈로그 기준으로 확인한다. 사용자 생성 구단이 같은 테이블에 있으면 전체 DB 행 수와 이107개를 혼동하지 않는다.
4. 코드별 엠블럼 경로·새 코드가 포함된 세이브 저장/복원·기존 부모 구단의 1군/퓨처스 시즌 기록을 확인한다. 군 복무 시즌은 현재 제출 제외 정책을 따른다.

현재 카탈로그에는 중복 code가 없으며, 명단·개수·표시명은 아래 소스와 대조했다. 백엔드 반영 완료를 의미하지는 않는다.

## 9. 기준 소스

- [구단·한국 학교·리그 편성](../frontend/src/content/teams.ts): 일반 프로42개, 전용4개, 한국 고교12개, 조 편성과 표시명.
- [일본 학교](../frontend/src/content/japanSchools.ts): 일본 고교49개, 원명·지역·기준 연도.
- [백엔드 공통 시드](../backend/scripts/seed.py): 현재 일반 프로42개.
- [백엔드 팀 모델](../backend/app/models/team.py), [팀 응답 스키마](../backend/app/schemas/team.py), [시즌 기록 처리](../backend/app/services/season_service.py).
- [퓨처스 변경 기록](FUTURES_AND_STATS_027.md), [일본 리그·학교 변경 기록](JAPAN_LEAGUES_028.md), [실행 환경 점검](../frontend/docs/QA_2026-11-15_MAIN.md).

이 문서는 프론트에 등록한 데이터를 전달한다. 실제 리그·학교 명단의 최신성을 새로 조사한 문서는 아니며, 이후 콘텐츠를 바꾸면 위 소스가 우선이다.
