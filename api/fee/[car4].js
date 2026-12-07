const handler = require('../../lib/handler');
const { getFee } = require('../../lib/parking');

module.exports = handler(getFee);
