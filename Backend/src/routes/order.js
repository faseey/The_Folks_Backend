const express = require("express");
const router = express.Router();
const {createOrder,getAllOrders,getOrderById,cancelOrder,getUserOrders} = require("../controllers/order"
)

router.post("/create-order", createOrder);
//router.get("/:order_id", getOrderById);
router.get("/user_orders", getUserOrders);
router.put("/cancel/:order_id", cancelOrder);


//ADMIN based
router.get("/", getAllOrders);
module.exports = router;