const { isCar4 } = require('./parking');

// Vercel 함수용: /api/{cars|fee}/[car4]
module.exports = (fn) => async (req, res) => {
  const { car4 } = req.query;
  if (!isCar4(car4)) return res.status(400).json({ error: '차량번호 4자리 숫자를 입력하세요.' });
  try {
    res.status(200).json(await fn(car4));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};
