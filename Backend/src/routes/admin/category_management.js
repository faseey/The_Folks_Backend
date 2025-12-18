const express = require("express")
const router = express.Router();
const {getCategories, updateDiscount , createCategory , updateSizeGroup} = require("../../controllers/admin/category_management")


router.get('/all' ,getCategories )
router.put('/update-discount' ,updateDiscount )
router.post('/create' ,createCategory )
router.put('/update-sizegroup' ,updateSizeGroup )


module.exports = router;