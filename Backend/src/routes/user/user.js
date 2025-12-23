const express = require("express")
const {userSignup,userLogin,userSignout,userInfo,updateUserInfo , verifyOTP, resendOTP,forgotPassword,resetPassword,resendPasswordResetOTP } = require("../../controllers/user/user");
const router = express.Router();
const {userOnly} = require("../../middlewares/authentication")

//user
router.post('/signup',userSignup);
router.post('/signin', userLogin);
router.get('/signout',userOnly ,userSignout);

//profileinfo
router.get("/me",userOnly,userInfo);
router.post("/me/",userOnly,updateUserInfo);

//verification
router.post("/verifyotp/",verifyOTP);
router.post("/resendotp/",resendOTP);


// Password Reset Routes
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/resend-password-otp", resendPasswordResetOTP);
module.exports = router;
