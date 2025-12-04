const cron = require("node-cron");
const { processExpiredReservations } = require("../services/reservationService");

/**
 * Initialize all scheduled jobs
 * Call this ONCE in your server startup (app.js or server.js)
 */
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