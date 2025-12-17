const express = require("express")

const {adminOnly} = require("../../middlewares/authentication");
const { adminSignout, updateAdminInfo, adminInfo, adminLogin } = require("../../controllers/admin/adminauth");
const router = express.Router();
//admin

router.post('/admin/signin',adminLogin);
router.get("/admin/me",adminInfo);
router.post("/admin/me/",updateAdminInfo);
router.post("/admin/signout/",adminSignout);




module.exports = router;
