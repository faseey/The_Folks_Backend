const express = require("express")
const {userSignup,userLogin,adminLogin,userSignout,userInfo,updateUserInfo ,getShippingAddresses,updateShippingAddress} = require("../controllers/user")

const router = express.Router();
//admin

router.post('/admin/signin',adminLogin);



//user
router.post('/signup',userSignup);
router.post('/signin', userLogin);
router.post('/signout', userSignout);
router.get("/me",userInfo);
router.post("/me/",updateUserInfo);
router.get("/shipping", getShippingAddresses);
router.post("/shipping", updateShippingAddress);

module.exports = router;
