const express = require("express");
const stripe = require("../config/stripe");
const { handleWebhook , createPaymentIntent} = require("../controllers/paymentjs");

const router = express.Router();

router.post("/webhook", express.raw({ type: "application/json" }), handleWebhook);



router.post("/create-payment-intent", createPaymentIntent);

module.exports = router;

module.exports = router;
