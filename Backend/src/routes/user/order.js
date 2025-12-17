const express = require("express");
const router = express.Router();
const {createOrder,getAllOrders,getOrderById,cancelOrder,getUserOrders} = require("../../controllers/user/order"
)

router.post("/create-order", createOrder);
router.get("/user_orders", getUserOrders);
router.get("/:order_id", getOrderById);
router.put("/cancel/:order_id", cancelOrder);


//ADMIN based
router.get("/", getAllOrders);
module.exports = router;