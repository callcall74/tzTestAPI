require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const sql = require('mssql');

// 주차장 / 장비 / 요금계산 사용자 정보 (.env)
const PARK_CD = Number(process.env.PARK_CD);
const DEVICE_TYPE_CD = Number(process.env.DEVICE_TYPE_CD);
const DEVICE_CD = Number(process.env.DEVICE_CD);
const CALC_USER = process.env.CALC_USER;

for (const key of ['PARK_CD', 'DEVICE_TYPE_CD', 'DEVICE_CD', 'CALC_USER']) {
  if (!process.env[key]) {
    console.error(`.env 에 ${key} 값이 없습니다.`);
    process.exit(1);
  }
}

const dbConfig = {
  server: process.env.DB_SERVER,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE || undefined,
  options: { encrypt: false, trustServerCertificate: true, useUTC: false },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
};

let poolPromise;
function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(dbConfig).connect().catch((err) => {
      poolPromise = null;
      throw err;
    });
  }
  return poolPromise;
}

const pad = (n) => String(n).padStart(2, '0');
// DB datetime 은 로컬 시각 그대로 다루므로 로컬 기준으로 포맷
function fmt(d) {
  if (!(d instanceof Date)) return d ?? null;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function findByCar4Num(pool, car4) {
  const r = await pool.request()
    .input('ParkCd', sql.Int, PARK_CD)
    .input('CarNo', sql.NVarChar, car4)
    .execute('usp_Kiosk_FindbyCar4Num');
  return r.recordset || [];
}

async function outKindCar(pool, carNo, outDt) {
  const r = await pool.request()
    .input('ParkCd', sql.Int, PARK_CD)
    .input('CarNo', sql.NVarChar, carNo)
    .input('OutDt', sql.VarChar, outDt)
    .input('DeviceTypeCd', sql.Int, DEVICE_TYPE_CD)
    .input('DeviceCd', sql.Int, DEVICE_CD)
    .execute('usp_Lpr_OutKindCar');
  return (r.recordset || [])[0] || null;
}

async function calcFee(pool, parkingNo, carNo, outDt) {
  const r = await pool.request()
    .input('ParkCd', sql.Int, PARK_CD)
    .input('ParkingNo', sql.VarChar, String(parkingNo))
    .input('CarNo', sql.NVarChar, carNo)
    .input('OutDt', sql.VarChar, outDt)
    .input('User', sql.VarChar, CALC_USER)
    .execute('usp_Kiosk_CalcFee');
  return (r.recordset || [])[0] || null;
}

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

// 차량번호 4자리 → 입차 목록
app.get('/api/cars/:car4', async (req, res) => {
  const { car4 } = req.params;
  if (!/^\d{4}$/.test(car4)) return res.status(400).json({ error: '차량번호 4자리 숫자를 입력하세요.' });
  try {
    const pool = await getPool();
    const rows = await findByCar4Num(pool, car4);
    res.json(rows.map((c) => ({ parkingNo: c.ParkingNo, inCarNo: c.InCarNo, inDt: fmt(c.InDt) })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// 차량번호 4자리 → 입차 정보 + 현재 요금
app.get('/api/fee/:car4', async (req, res) => {
  const { car4 } = req.params;
  if (!/^\d{4}$/.test(car4)) return res.status(400).json({ error: '차량번호 4자리 숫자를 입력하세요.' });
  try {
    const pool = await getPool();
    const cars = await findByCar4Num(pool, car4);
    const outDt = fmt(new Date());

    const results = [];
    for (const c of cars) {
      const item = {
        parkingNo: c.ParkingNo,
        inCarNo: c.InCarNo,
        inDt: fmt(c.InDt),
        outDt,
        isPossibleOut: null,
        message: null,
        fee: null,
      };
      const kind = await outKindCar(pool, c.InCarNo, outDt);
      if (kind) {
        item.isPossibleOut = !!kind.IsPossibleOut;
        item.message = [kind.UpMsg, kind.DownMsg].map((s) => (s || '').trim()).filter(Boolean).join(' ') || null;
      }
      // IsPossibleOut 이 0 일 때만 요금 계산
      if (kind && !kind.IsPossibleOut) {
        const f = await calcFee(pool, c.ParkingNo, c.InCarNo, outDt);
        if (f) {
          item.fee = {
            parkingTm: f.ParkingTm,
            parkingFee: f.ParkingFee,
            prePayAmt: f.PrePayAmt,
            dcAmt: f.DcAmt,
            sttlAmt: f.SttlAmt,
            msg: f.Msg || null,
          };
        }
      }
      results.push(item);
    }
    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`주차요금 조회 서버 실행: http://localhost:${PORT}`));
