# Healthier 🏋️

오늘 먹은 **식단**과 **운동 기록(부위 · 머신 · 세트)** 을 인스타그램처럼 공유하는 운동인들의 SNS.

> 웹(모바일 비율)으로 동작하는 MVP입니다. 백엔드는 **Firebase**(구글 로그인 + Firestore)를 사용하고,
> Firebase 설정이 없으면 브라우저 `localStorage`에 저장하는 **로컬 모드**(예시 데이터 포함)로 실행됩니다.

## 실행 방법

```bash
npm install
npm run dev
```

터미널에 뜨는 주소(기본 http://localhost:5173)를 브라우저에서 열면 됩니다.

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 |
| `npm run build` | 타입 체크 + 프로덕션 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과 미리보기 |
| `npm run lint` | oxlint 검사 |

- **로컬 모드** (`.env.local` 없음): 가입 화면에서 닉네임·아이디를 입력하거나 **예시 계정**으로 둘러보기.
  예시 데이터로 되돌리려면 *프로필 → ⚙️ → 데이터 초기화*.
- **Firebase 모드** (`.env.local` 있음): *Google로 시작하기* → 프로필 만들기. 모든 사용자가 같은 데이터를 실시간으로 공유합니다.

## Firebase 연결하기

1. [Firebase 콘솔](https://console.firebase.google.com)에서 **프로젝트 추가** (Google Analytics는 꺼도 됩니다)
2. 프로젝트 홈에서 **웹 앱 추가(`</>`)** → 앱 등록 → 화면에 나오는 `firebaseConfig` 값 확인
3. **Authentication** → 시작하기 → 로그인 방법 → **Google** 사용 설정 → 저장
4. **Firestore Database** → 데이터베이스 만들기 → 위치 **`asia-northeast3` (서울)** → **프로덕션 모드**
   (위치는 나중에 바꿀 수 없습니다)
5. Firestore → **규칙** 탭 → 이 저장소의 [`firestore.rules`](firestore.rules) 내용을 통째로 붙여넣고 **게시**
6. 프로젝트 폴더에서 설정 파일 만들기
   ```bash
   cp .env.example .env.local
   ```
   `.env.local`에 2번의 값을 채우고 `npm run dev`를 다시 실행합니다. (`.env.local`은 Git에 올라가지 않습니다)
7. 나중에 Vercel 등에 배포하면 *Authentication → 설정 → 승인된 도메인*에 배포 주소를 추가합니다. (`localhost`는 기본 허용)

## 음식 검색 (식약처 식품영양성분DB)

식단 기록에서 음식 이름(예: 엽기떡볶이, 햄버거)을 검색하고 먹은 양을 입력하면 칼로리·탄단지를 대략적으로 환산합니다.
외식·프랜차이즈 메뉴와 가공식품이 들어 있고, 정확한 메뉴가 없으면 음식 종류로 다시 찾습니다(엽기떡볶이 → 떡볶이).

1. [공공데이터포털](https://www.data.go.kr)에서 **식품의약품안전처_식품영양성분DB정보** 활용신청 (개발계정은 자동승인)
2. 마이페이지에서 **일반 인증키(Decoding)** 복사
3. `.env.local`과 Vercel 환경변수에 `DATA_GO_KR_SERVICE_KEY=인증키` 추가 → 개발 서버 재시작 / Vercel 재배포
4. 확인: `/api/foods?q=햄버거` (원본 응답 확인은 `&raw=1`)

- 호출 흐름: 브라우저 → `/api/foods` (Vercel 함수, 키 보관) → 공공데이터포털 → 음식 → 가공식품 순 정렬. 같은 검색어는 CDN에 하루 캐시됩니다.
- 검색어 보정: 계란→달걀 (DB 표기 기준). 자주 먹는 기본 식재료는 '빠르게 추가'를 이용하세요.
- DB 구조와 개발 중 시행착오: [`docs/food-search-notes.md`](docs/food-search-notes.md)
- 로컬 개발에서는 `vite.config.ts`의 미들웨어가 같은 `api/foods.ts`를 실행합니다.
- 키가 없으면 검색 칸에 안내만 표시되고, 빠른 추가·직접 입력은 그대로 쓸 수 있습니다.

## 배포 (Vercel)

1. [vercel.com](https://vercel.com) → GitHub로 로그인 → **Add New → Project** → `healthier` 레포 **Import**
2. Framework Preset은 **Vite** (자동 인식), 빌드 설정은 기본값 그대로
3. **Environment Variables**에 `.env.local`의 값(`VITE_FIREBASE_*`, `DATA_GO_KR_SERVICE_KEY`)을 추가 → **Deploy**
4. Firebase 콘솔 → Authentication → 설정 → **승인된 도메인**에 `xxx.vercel.app` 주소 추가
5. 이후에는 `main` 브랜치에 push할 때마다 자동으로 다시 배포됩니다.

`vercel.json`은 `/post/...` 같은 주소로 바로 들어가거나 새로고침해도 404가 나지 않도록 모든 경로를 `index.html`로 보내는 설정입니다.

### Firestore 구조

| 컬렉션 | 내용 |
| --- | --- |
| `users/{uid}` | 프로필 — 닉네임, 아이디, 소개, 목표, 아바타 색, 팔로잉 목록 |
| `handles/{handle}` | `{ uid }` — @아이디 중복 방지 (트랜잭션으로 선점) |
| `posts/{postId}` | 식단·운동 게시물, 좋아요(`likes[]`), 댓글(`comments[]`) |
| `postPhotos/{postId}` | 압축한 사진 data URL |

> **사진을 Cloud Storage가 아닌 Firestore에 저장하는 이유**: 2026년 2월부터 Cloud Storage는
> Blaze(카드 등록) 요금제가 필수입니다. 무료 Spark 요금제로 운영하기 위해 사진을 1MiB 미만으로 압축해 Firestore에 저장합니다.

보안 규칙 요약: 로그인한 사용자만 읽기 · 자기 프로필/게시물만 쓰기 · 남의 게시물은 *내 좋아요·내 댓글*만 추가/수정/삭제 ·
남의 프로필은 *팔로잉 목록에서 나를 빼는 것*(팔로워 삭제)만 가능.

> `firestore.rules`를 고친 뒤에는 Firebase 콘솔 **Firestore → 규칙**에 다시 붙여넣고 **게시**해야 적용됩니다.

(선택) 로컬 에뮬레이터: `npm i -g firebase-tools` 후 `firebase emulators:start`, `.env.local`에 `VITE_USE_EMULATORS=true`.

## 주요 기능

### 홈 피드
- 팔로우한 사람 + 내 게시물, **전체 / 운동 / 식단** 필터
- 상단 **오늘 오운완** 줄 — 오늘 운동을 올린 친구에게 주황 링 표시
- 좋아요(더블탭 지원), 댓글, 게시물 상세
- 내 게시물 수정·삭제(사진 교체 포함), 내 댓글 수정·삭제, 수정한 글에는 '수정됨' 표시

### 운동 기록
- 부위 7종(가슴·등·어깨·하체·팔·복근·유산소), 종목 사전 60여 개
- 기구 구분(바벨·덤벨·머신·케이블·스미스·맨몸·유산소) + **머신 브랜드·모델 메모**
- 세트별 무게 × 횟수, 유산소는 시간·거리, 운동 시간, 컨디션(1~5)
- **지난 기록 자동 불러오기** — 같은 종목을 마지막으로 했을 때의 세트를 미리 채워 줌 (점진적 과부하)
- 총 볼륨(Σ 무게×횟수)·세트 수 자동 계산

### 식단 기록
- 끼니(아침·점심·저녁·간식·운동 전/후), 자주 먹는 음식 빠른 추가, 직접 입력
- 칼로리 · 탄수화물 · 단백질 · 지방 합계와 비율 막대
- 사진 첨부(자동 리사이즈·압축)

### 내 기록 (통계)
- 연속 운동 일수, 이번 주 운동 일수·볼륨, 오늘 섭취 칼로리
- **이번 주 부위 밸런스** — 안 한 부위는 "쉬는 중"으로 표시
- **운동 잔디** (최근 16주), **개인 최고 기록(PR)** + 추정 1RM(Epley)

### 탐색 · 프로필
- 사람 · 종목 · 머신 · 음식 · 해시태그 통합 검색, 부위 필터, 인기 태그
- 프로필: 팔로우, 게시물 그리드, 운동 잔디, 프로필 편집
- 팔로워·팔로잉 목록 (프로필 숫자 탭): 팔로잉 취소, 팔로워 삭제, 맞팔로우

## 기술 스택

- **Vite + React 19 + TypeScript**
- **Tailwind CSS v4** (디자인 토큰은 `src/index.css`의 `@theme`)
- **Firebase** — Authentication(Google), Cloud Firestore(실시간 구독 · 오프라인 캐시)
- **React Router v7**, 아이콘 **lucide-react**, 폰트 Pretendard

## 폴더 구조

```
src/
├─ types.ts              # 데이터 모델 (User, Post, ExerciseEntry, FoodItem …)
├─ data/
│  ├─ exercises.ts       # 부위·기구·종목 사전, 라벨
│  ├─ foods.ts           # 음식 영양정보 프리셋
│  └─ seed.ts            # 예시 유저·게시물
├─ lib/
│  ├─ store.ts           # 전역 상태 + useDB 훅 + actions (화면은 여기만 사용)
│  ├─ backend/
│  │  ├─ types.ts        # 저장소 인터페이스
│  │  ├─ local.ts        # localStorage 구현 (로컬 모드)
│  │  └─ firebase.ts     # Firebase Auth + Firestore 구현
│  ├─ firebaseConfig.ts  # .env.local 읽기, 모드 결정
│  ├─ errors.ts          # 오류 메시지 한국어화
│  ├─ calc.ts            # 칼로리·탄단지·볼륨 계산
│  ├─ stats.ts           # 잔디·연속일수·부위 밸런스·PR
│  ├─ history.ts         # 지난 기록 찾기
│  ├─ image.ts           # 사진 압축
│  └─ time.ts            # 상대 시간, 날짜 키
├─ components/
│  ├─ layout/            # 앱 셸, 하단 탭, 헤더
│  ├─ post/              # 게시물 카드, 운동/식단 요약, 댓글, 타일
│  ├─ form/              # 운동·식단 작성 폼, 종목 선택 시트
│  ├─ stats/             # 잔디, 부위 밸런스
│  └─ feed/              # 오늘 오운완 줄
└─ pages/                # 피드, 탐색, 기록하기, 내 기록, 프로필, 게시물 상세, 로그인, 온보딩
firestore.rules          # Firestore 보안 규칙 (콘솔에 붙여넣기 또는 firebase deploy)
firebase.json            # Firebase CLI · 에뮬레이터 설정
vercel.json              # Vercel 배포 설정 (SPA 경로)
api/foods.ts             # 음식 검색 API (식약처 영양DB 프록시, Vercel 함수)
docs/food-search-notes.md  # 음식 검색 개발 노트 (DB 구조 실측, 시행착오)
.env.example             # Firebase 설정 템플릿
```

## 로드맵

- [x] Firebase Authentication (구글 로그인)
- [x] Firestore 실시간 DB + 보안 규칙
- [x] 사진 저장 (Firestore, 무료 요금제)
- [ ] 프로필 사진 업로드
- [ ] 피드 페이지네이션 (현재 최근 300개 실시간 구독)
- [ ] 식약처 식품영양성분 DB 공공 API로 음식 검색
- [x] 게시물·댓글 수정, 팔로워·팔로잉 목록 관리
- [ ] 알림(좋아요·댓글·팔로우)
- [ ] 루틴(분할) 저장 및 불러오기, 휴식 타이머
- [ ] Figma 디자인 반영 후 모바일 앱(PWA 또는 React Native) 전환
