const express = require("express");
const router = express.Router();
const productController = require("../../controllers/user/product");

// Fetch all products
router.get("/",productController.getAllProducts);

// Fetch by gender
router.get("/gender/:gender", productController.getProductsByGender);

// Fetch by category and gender
router.get("/category/:name/:gender", productController.getProductsByCategory);

// Fetch single product
router.get("/:sku", productController.getProductById);


router.get("/sales/discounted", productController.getDiscountedProducts);


module.exports = router;
