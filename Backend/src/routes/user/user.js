const express = require("express")
const {userSignup,userLogin,adminLogin,userSignout,userInfo,updateUserInfo } = require("../../controllers/user/user");
const {adminOnly} = require("../../middlewares/authentication")
const router = express.Router();
//admin

router.post('/admin/signin',adminLogin);
router.get("/admin/me",adminOnly,userInfo);
router.post("/admin/me/",adminOnly,updateUserInfo);



//user
router.post('/signup',userSignup);
router.post('/signin', userLogin);
router.get('/signout', userSignout);
router.get("/me",userInfo);
router.post("/me/",updateUserInfo);

module.exports = router;
