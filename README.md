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

주차장(901), 장비(DeviceTypeCd=764, DeviceCd=12), 요금계산 사용자(MINQ-TEST)는 `server.js` 상단에 하드코딩되어 있습니다.
