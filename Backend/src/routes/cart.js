const  express = require ("express");
const { addToCart } =  require("../controllers/cart");

const router = express.Router();

// POST /cart/add
router.post("/add", addToCart);

module.exports =  router;
