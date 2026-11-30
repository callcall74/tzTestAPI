const sql = require('mssql');

const REQUIRED_ENV = ['DB_SERVER', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'PARK_CD', 'DEVICE_TYPE_CD', 'DEVICE_CD', 'CALC_USER'];

// 주차장 / 장비 / 요금계산 사용자 정보 (환경변수)
function settings() {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
  if (missing.length) throw new Error(`환경변수 값이 없습니다: ${missing.join(', ')}`);
  return {
    parkCd: Number(process.env.PARK_CD),
    deviceTypeCd: Number(process.env.DEVICE_TYPE_CD),
    deviceCd: Number(process.env.DEVICE_CD),
    calcUser: process.env.CALC_USER,
  };
}

let poolPromise;
function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool({
      server: process.env.DB_SERVER,
      port: Number(process.env.DB_PORT),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE || undefined,
      options: { encrypt: false, trustServerCertificate: true, useUTC: false },
      pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
    }).connect().catch((err) => {
      poolPromise = null;
      throw err;
    });
  }
  return poolPromise;
}

const pad = (n) => String(n).padStart(2, '0');
// DB datetime 은 로컬 시각 그대로 다루므로 로컬 기준으로 포맷 (useUTC: false)
function fmt(d) {
  if (!(d instanceof Date)) return d ?? null;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// 서버 시간대(호스팅은 UTC)와 무관하게 한국 시각으로 현재 시각 생성
function nowKst() {
  return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul', hour12: false });
}

const isCar4 = (s) => /^\d{4}$/.test(s);

async function findByCar4Num(pool, s, car4) {
  const r = await pool.request()
    .input('ParkCd', sql.Int, s.parkCd)
    .input('CarNo', sql.NVarChar, car4)
    .execute('usp_Kiosk_FindbyCar4Num');
  return r.recordset || [];
}

async function outKindCar(pool, s, carNo, outDt) {
  const r = await pool.request()
    .input('ParkCd', sql.Int, s.parkCd)
    .input('CarNo', sql.NVarChar, carNo)
    .input('OutDt', sql.VarChar, outDt)
    .input('DeviceTypeCd', sql.Int, s.deviceTypeCd)
    .input('DeviceCd', sql.Int, s.deviceCd)
    .execute('usp_Lpr_OutKindCar');
  return (r.recordset || [])[0] || null;
}

async function calcFee(pool, s, parkingNo, carNo, outDt) {
  const r = await pool.request()
    .input('ParkCd', sql.Int, s.parkCd)
    .input('ParkingNo', sql.VarChar, String(parkingNo))
    .input('CarNo', sql.NVarChar, carNo)
    .input('OutDt', sql.VarChar, outDt)
    .input('User', sql.VarChar, s.calcUser)
    .execute('usp_Kiosk_CalcFee');
  return (r.recordset || [])[0] || null;
}

// 차량번호 4자리 → 입차 목록
async function getCars(car4) {
  const s = settings();
  const pool = await getPool();
  const rows = await findByCar4Num(pool, s, car4);
  return rows.map((c) => ({ parkingNo: c.ParkingNo, inCarNo: c.InCarNo, inDt: fmt(c.InDt) }));
}

// 차량번호 4자리 → 입차 정보 + 현재 요금
async function getFee(car4) {
  const s = settings();
  const pool = await getPool();
  const cars = await findByCar4Num(pool, s, car4);
  const outDt = nowKst();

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
    const kind = await outKindCar(pool, s, c.InCarNo, outDt);
    if (kind) {
      item.isPossibleOut = !!kind.IsPossibleOut;
      item.message = [kind.UpMsg, kind.DownMsg].map((m) => (m || '').trim()).filter(Boolean).join(' ') || null;
    }
    // IsPossibleOut 이 0 일 때만 요금 계산
    if (kind && !kind.IsPossibleOut) {
      const f = await calcFee(pool, s, c.ParkingNo, c.InCarNo, outDt);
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
  return results;
}

module.exports = { isCar4, getCars, getFee, settings };
