# 주차요금 조회

차량번호 뒤 4자리로 입차 정보와 현재 주차요금을 조회하는 로컬 웹/API 서버입니다.

## 실행

```bash
npm install
npm start
```

브라우저에서 http://localhost:3000 접속.

`.env` 파일에 DB 접속 정보가 필요합니다 (`.env.example` 참고, 비밀번호에 `#`이 있으면 큰따옴표로 감싸기).

## API

| 경로 | 설명 |
|---|---|
| `GET /api/cars/:car4` | `usp_Kiosk_FindbyCar4Num` → 입차 목록 (ParkingNo, InCarNo, 입차시간) |
| `GET /api/fee/:car4` | 입차 목록 → `usp_Lpr_OutKindCar` → IsPossibleOut 이 0 이면 `usp_Kiosk_CalcFee` 로 요금 계산 |

주차장(`PARK_CD`), 장비(`DEVICE_TYPE_CD`, `DEVICE_CD`), 요금계산 사용자(`CALC_USER`)는 모두 `.env` 에서 설정합니다.

## 외부 접속 (Vercel)

https://tz-parking-fee.vercel.app 에 배포되어 있습니다. 화면은 `public/`, API 는 `api/cars/[car4].js`, `api/fee/[car4].js` (Vercel 함수, 서울 리전 `icn1`) 가 처리하고, DB 로직은 `lib/parking.js` 를 `server.js` 와 함께 씁니다.

- DB 접속 정보 등 `.env` 값은 Vercel 프로젝트 환경변수(Production)에 등록되어 있습니다. 값을 바꾸면 다시 배포해야 반영됩니다.
- GitHub 저장소가 연결되어 있어 `main` 에 푸시하면 자동으로 배포됩니다. 직접 배포: `npx vercel deploy --prod`

## 외부 접속 (Cloudflare 임시 터널, 예비)

Vercel 대신 이 PC 서버를 실행하고 Cloudflare 임시 터널로 외부에 공개합니다. 화면과 API 모두 `server.js` 가 제공하므로 터널 주소 하나로 접속합니다.

```bash
node server.js
```
```bash
cloudflared tunnel --url http://localhost:3000
```

터널 출력의 `https://xxxx.trycloudflare.com` 이 접속 주소입니다 (실행할 때마다 바뀜). PC 가 꺼지거나 둘 중 하나가 종료되면 접속이 안 됩니다.

`netlify.toml` 은 이전 Netlify 배포 설정으로, 배포할 때마다 크레딧(프로덕션 배포 1회 15)이 들어 현재는 사용하지 않습니다.
