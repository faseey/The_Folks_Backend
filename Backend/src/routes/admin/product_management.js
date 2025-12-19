const express = require("express")
const router = express.Router();
const upload = require("../../middlewares/upload")
const {addProduct ,getAllProducts} = require("../../controllers/admin/product_management")


router.post('/create-product',upload.single("images"), addProduct)
router.get('/', getAllProducts)





module.exports = router