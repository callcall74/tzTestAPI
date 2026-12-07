const handler = require('../../lib/handler');
const { getCars } = require('../../lib/parking');

module.exports = handler(getCars);
