const  express = require ("express");
const { addToCart , getCart , removeCartItem  , clearCart,getUserCart , updateCartItemQuantity , checkoutCart} =  require("../controllers/cart");

const router = express.Router();

router.post("/add", addToCart);
router.get("/:cartId", getCart);
router.get("/user/:userId", getUserCart);  // NEW
router.put("/item/:cartItemId", updateCartItemQuantity);  // NEW
router.delete("/item/:cartItemId", removeCartItem);
router.delete("/:cartId/clear", clearCart);
router.post("/checkout/:cartId" , checkoutCart)

module.exports =  router;
