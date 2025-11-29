const express = require("express");
const router = express.Router();
const {createOrder,getAllOrders,getOrderById} = require("../controllers/order"
)

router.post("/create-order", createOrder);
router.get("/", getAllOrders);
router.get("/:order_id", getOrderById);

module.exports = router;