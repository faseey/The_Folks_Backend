const express = require("express")
const {userSignup,userLogin,userSignout,userInfo,updateUserInfo , verifyOTP, resendOTP } = require("../../controllers/user/user");
const router = express.Router();

//user
router.post('/signup',userSignup);
router.post('/signin', userLogin);
router.get('/signout', userSignout);
router.get("/me",userInfo);
router.post("/me/",updateUserInfo);
router.post("/verifyotp/",verifyOTP);
router.post("/resendotp/",resendOTP);

module.exports = router;
