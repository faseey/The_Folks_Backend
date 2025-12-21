const express = require("express")
const router = express.Router();
const upload = require("../../middlewares/upload")
const {addProduct ,getAllProducts} = require("../../controllers/admin/product_management")


router.post('/add',upload.array("images",5), addProduct)
router.get('/', getAllProducts)





module.exports = router