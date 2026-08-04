# 어린이집 폐원정보 조회 (임시 테스트 사이트)

allero-buddy와는 별개의 임시 프로젝트입니다. 어린이집통합공시 API 중
**cpmsapi019 (월별 폐지시설 조회)** 를 사용합니다.

## 로컬 실행

```bash
npm install
$env:CHILDCARE_API_KEY="발급받은인증키"   # PowerShell 기준
npm start
```
브라우저에서 http://localhost:3000 접속.

## Vercel로 배포하기

이 프로젝트는 두 부분으로 나뉘어 있어요:
- `public/` — 브라우저에서 보이는 화면 (정적 파일)
- `api/index.js` — 실제 API 호출/필터링 로직 (Vercel에서는 "서버리스 함수"로 실행됨)
- `vercel.json` — 이 두 개를 어떻게 연결할지 알려주는 설정 파일

### 방법 A — Vercel CLI로 바로 배포 (깃허브 없이, 가장 빠름)

1. Node.js가 있는 상태에서, PowerShell에 아래를 한 번만 입력해서 Vercel CLI 설치:
   ```
   npm install -g vercel
   ```
2. 이 프로젝트 폴더 안에서:
   ```
   vercel login
   ```
   (이메일/깃허브 계정으로 로그인 — 브라우저 창이 뜹니다)
3. 그대로 이 폴더에서:
   ```
   vercel
   ```
   질문이 몇 개 나오는데 전부 기본값(엔터)으로 넘어가도 됩니다.
   - "Set up and deploy?" → Y
   - "Which scope?" → 본인 계정 선택
   - "Link to existing project?" → N (처음이면)
   - "What's your project's name?" → 그냥 엔터 (또는 원하는 이름)
   - "In which directory is your code located?" → 그냥 엔터
4. 배포가 끝나면 `https://프로젝트이름.vercel.app` 같은 주소가 나옵니다. **아직 인증키를 안 넣었으니 이 상태로는 API가 안 됩니다** — 다음 단계로.

### 인증키 등록 (필수)

키를 절대 코드에 직접 쓰지 말고, Vercel의 환경변수 기능으로 등록하세요:

1. https://vercel.com 로그인 → 방금 만든 프로젝트 클릭
2. **Settings → Environment Variables**
3. Key: `CHILDCARE_API_KEY`, Value: `발급받은인증키` 입력 → Save
4. 반영을 위해 재배포:
   ```
   vercel --prod
   ```
   (또는 Vercel 대시보드에서 "Redeploy" 버튼 클릭)

### 방법 B — GitHub 연동 (allero-buddy처럼 관리하고 싶다면)

1. 이 폴더를 새 GitHub 저장소로 push
2. https://vercel.com → New Project → 그 저장소 선택 → Import
3. Environment Variables에 `CHILDCARE_API_KEY` 추가 (위와 동일)
4. Deploy 클릭 — 이후로는 GitHub에 push할 때마다 자동 재배포됩니다

## API 스펙 요약 (OpenAPI서비스명세서_019_v1_0 기준)

- 엔드포인트: `http://api.childcare.go.kr/mediate/rest/cpmsapi019/cpmsapi019/request`
- 요청 파라미터: `key`(인증키), `yyyymm`(조회연월, YYYYMM 형식)
- 응답: 그 달 전국 폐원 목록. 지역 필터는 응답의 `arcode`(시군구코드)로 서버에서 처리
- 시 단위 조회는 `public/index.html`의 `CITY_LIST`에서 여러 구 코드를 합쳐서 처리

## 구조

```
childcare-closure-checker/
├── api/index.js       # 실제 로직 (Vercel 서버리스 함수 / 로컬 공용)
├── server.js          # 로컬 실행용 진입점 (app.listen만 담당)
├── public/index.html  # 화면 (연도/월 선택, 시도/시군구, 엑셀 다운로드)
├── vercel.json        # Vercel 배포 설정
└── package.json
```

## 알려진 한계

- 폐원(폐지)만 다룹니다 — 휴원(휴지)까지 보려면 `cpmsapi030`을 구 단위로 추가 연동해야 합니다.
- 원본 응답 확인: `/api/raw?yyyymm=202606`
