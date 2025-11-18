const express = require("express")
const {userSignup} = require("../controllers/user")

const router = express.Router();

router.post('/signup', userSignup);
//router.get('/signin', login);

module.exports = router;
