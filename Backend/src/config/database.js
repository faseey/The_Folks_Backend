const { PrismaClient } = require('../generated/prisma/index.js');

const prisma = new PrismaClient({
  log: ['query', 'error', 'warn'],
});

module.exports = prisma;