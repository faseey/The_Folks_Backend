const express = require("express");
const router = express.Router();
const productController = require("../controllers/product");

// Fetch all products
router.get("/", productController.getAllProducts);

// Fetch by gender
router.get("/gender/:gender", productController.getProductsByGender);

// Fetch by category
router.get("/category/:categoryId", productController.getProductsByCategory);

// Fetch single product
router.get("/:id", productController.getProductById);

module.exports = router;
