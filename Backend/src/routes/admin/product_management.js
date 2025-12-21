const express = require("express")
const router = express.Router();
const upload = require("../../middlewares/upload")
const {addProduct ,getProducts} = require("../../controllers/admin/product_management")


router.post('/add',upload.array("images",5), addProduct)
router.get('/', getProducts)





module.exports = router