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

## Netlify 배포 (PC 터널 방식)

DB 서버가 외부(Netlify) 접속을 막고 있어, API 는 DB 에 접속 가능한 이 PC 에서 실행하고 Cloudflare Tunnel 로 외부에 연결합니다. Netlify 는 `public/` 페이지만 제공하고 `/api/*` 요청을 터널 주소로 넘깁니다 (`netlify.toml`).

1. 로컬 API 서버 실행: `node server.js`
2. 터널 실행: `cloudflared tunnel --url http://localhost:3000` → 출력되는 `https://xxxx.trycloudflare.com` 주소 확인
3. 주소가 바뀌었으면 `netlify.toml` 의 `to` 를 새 주소로 바꾸고 `npx.cmd netlify deploy --prod`

PC 가 꺼지거나 두 프로그램 중 하나가 종료되면 사이트 조회가 안 됩니다. 임시 터널(trycloudflare)은 실행할 때마다 주소가 바뀝니다.
