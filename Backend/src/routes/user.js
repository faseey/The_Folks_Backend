const express = require("express")
const {userSignup,userLogin,adminLogin,userSignout} = require("../controllers/user")

const router = express.Router();
//admin

router.post('/admin/signin',adminLogin);



//user
router.post('/signup',userSignup);
router.post('/signin', userLogin);
router.post('/signout', userSignout);

module.exports = router;
