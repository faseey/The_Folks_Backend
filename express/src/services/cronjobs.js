const cron = require("node-cron");
const prisma = require("../config/database")
const {releaseReservation} = require("../services/reservationService")


async function processExpiredReservations() {
  try {
    console.log(`[CRON] Running expired reservation cleanup...`);

    const now = new Date();
    const expiredReservations = await prisma.stockReservation.findMany({
      where: {
        status: "HELD",
        expiresAt: { lt: now },
      },
      include: { items: true },
    });

    console.log(`[CRON] Found ${expiredReservations.length} expired reservations`);

    for (const reservation of expiredReservations) {
      try {
        await releaseReservation(reservation.id, "EXPIRED");
      } catch (err) {
        console.error(
          `[CRON ERROR] Failed to release reservation ${reservation.id}: ${err.message}`
        );
      }
    }

    console.log(`[CRON] Cleanup completed`);
  } catch (err) {
    console.error(`[CRON ERROR] ${err.message}`);
  }
}

function initializeCronJobs() {
  console.log("[CRON] Initializing scheduled jobs...");

  // Run every 3 minutes to process expired reservations
  cron.schedule("*/3 * * * *", async () => {
    try {
      await processExpiredReservations();
    } catch (err) {
      console.error("[CRON] Error in processExpiredReservations:", err.message);
    }
  });

  console.log("[CRON] Scheduled: Process expired reservations every 3 minutes");
}

module.exports = { initializeCronJobs };