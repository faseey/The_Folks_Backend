const express = require("express")

const {adminOnly} = require("../middlewares/authentication");
const { adminSignout, updateAdminInfo, adminInfo, adminLogin } = require("../../controllers/admin/adminauth");
const router = express.Router();
//admin

router.post('/admin/signin',adminLogin);
router.get("/admin/me",adminOnly,adminInfo);
router.post("/admin/me/",adminOnly,updateAdminInfo);
router.post("/admin/signout/",adminOnly,adminSignout);




module.exports = router;
