const  express = require ("express");
const { addToCart , getCart , removeCartItem  , clearCart,getUserCart , updateCartItemQuantity , checkoutCart} =  require("../controllers/cart");

const router = express.Router();

router.post("/add", addToCart);
router.post("/", getCart);
router.put("/updateitem", updateCartItemQuantity);  // NEW
router.delete("/removeitem/", removeCartItem);
router.delete("/clear", clearCart);
router.post("/checkout/" , checkoutCart)

module.exports =  router;
