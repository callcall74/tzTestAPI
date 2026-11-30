require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const { isCar4, getCars, getFee, settings } = require('./lib/parking');

try {
  settings();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const handle = (fn) => async (req, res) => {
  const { car4 } = req.params;
  if (!isCar4(car4)) return res.status(400).json({ error: '차량번호 4자리 숫자를 입력하세요.' });
  try {
    res.json(await fn(car4));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

app.get('/api/cars/:car4', handle(getCars));
app.get('/api/fee/:car4', handle(getFee));

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`주차요금 조회 서버 실행: http://localhost:${PORT}`));
