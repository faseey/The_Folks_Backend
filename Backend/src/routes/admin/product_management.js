const express = require("express")
const router = express.Router();
const {addProduct} = require("../../controllers/admin/product_management")


router.post('/create-product ', addProduct)





module.exports = router