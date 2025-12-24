const express = require("express");
const {createPaymentIntent , streamPaymentStatus} = require("../../controllers/user/payment.js");

const router = express.Router();



router.post("/create-payment-intent", createPaymentIntent);
router.get('/status/:reservationId', streamPaymentStatus);

module.exports = router;
