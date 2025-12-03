const express = require("express");
const router = express.Router();
const upload = require("../middlewares/upload")
const productController = require("../controllers/product");
const {adminOnly} = require("../middlewares/authentication")

//Admin specific routes
//add prducts
router.post("/add", upload.array("images", 5), adminOnly ,productController.addProduct);
// Fetch all products
router.get("/", adminOnly,productController.getAllProducts);

// Fetch by gender
router.get("/gender/:gender", productController.getProductsByGender);

// Fetch by category and gender
router.get("/category/:name/:gender", productController.getProductsByCategory);

// Fetch single product
router.get("/:id", productController.getProductById);

module.exports = router;
