const  express = require ("express");
const { addToCart , getCart , removeCartItem  , clearCart,getUserCart , updateCartItemQuantity , checkoutCart} =  require("../controllers/cart");

const router = express.Router();

router.post("/add", addToCart);
router.get("/", getCart);//
router.put("/updateitem", updateCartItemQuantity);  // NEW
router.delete("/removeitem/", removeCartItem);//post for flutter
router.get("/clear", clearCart);
router.post("/checkout/" , checkoutCart)//get for flutter

module.exports =  router;