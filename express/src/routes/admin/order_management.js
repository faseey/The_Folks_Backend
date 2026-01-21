const express = require("express")
const router = express.Router();
const {getAllOrders,getOrderById, updateStatus} = require("../../controllers/admin/order_management")


router.get("/all", getAllOrders);
router.get("/:order_id", getOrderById);
router.patch("/:order_id/:status", updateStatus);

module.exports = router;