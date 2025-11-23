const  express = require ("express");
const { addToCart , getCart , removeCartItem  , clearCart} =  require("../controllers/cart");

const router = express.Router();

// POST /cart/add
router.post("/add", addToCart);

router.get("/:cartId", getCart);  


router.delete("/item/:cartItemId", removeCartItem);


router.delete("/:cartId/clear", clearCart);

module.exports =  router;
