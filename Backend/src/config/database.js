const { PrismaClient } = require('../generated/prisma');

try {
  prisma = new PrismaClient({
    log: ['query', 'error', 'warn'],
  });
  console.log("Prisma client initialized successfully");
} catch (err) {
  console.error("Prisma client failed to initialize:", err.message);
  // Optional: exit the process if DB is unreachable at startup
  process.exit(1);
}

module.exports = prisma;