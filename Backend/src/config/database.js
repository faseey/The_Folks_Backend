const { PrismaClient } = require('../generated/prisma');

const prisma = new PrismaClient({
  log: ['query', 'error', 'warn'],
});

module.exports = prisma;