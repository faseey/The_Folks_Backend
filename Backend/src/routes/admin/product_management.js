const express = require("express")
const router = express.Router();
const upload = require("../../middlewares/upload")
const {addProduct ,getProducts , addVariantsToProduct , updateProductVariant, updateProduct, deleteProduct , deleteProductVariant} = require("../../controllers/admin/product_management")


router.post('/add',upload.array("images",5), addProduct)
router.get('/', getProducts)
router.post("/add-variant" , addVariantsToProduct);
router.put("/update-product/:id" , updateProduct);

router.put("/update-variant/:variant_id" , updateProductVariant);
router.delete("/delete-variant/:variant_id" , deleteProductVariant);
router.delete("/delete-product/:variant_id" , deleteProduct);




module.exports = router