const express = require("express")
const {userSignup,userLogin} = require("../controllers/user")

const router = express.Router();

router.post('/signup',userSignup);
router.post('/signin', userLogin);

module.exports = router;
