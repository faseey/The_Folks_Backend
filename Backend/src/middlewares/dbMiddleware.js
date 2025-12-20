const prisma = require("../config/database");

async function dbMiddleware(req, res, next) {
  try {
    await prisma.$connect(); // Tries to connect; will fail if DB unreachable
    next();
  } catch (err) {
    console.error("Neon DB unavailable:", err.message);
    res.status(503).json({ error: "Database is temporarily unavailable." });
  }
}

module.exports ={ dbMiddleware};