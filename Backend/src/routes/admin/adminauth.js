const express = require("express")

const {adminOnly } = require("../../middlewares/authentication");
const { adminSignout, updateAdminInfo, adminInfo, adminLogin } = require("../../controllers/admin/adminauth");
const router = express.Router();
//admin

router.post('/signin',adminLogin);
router.get("/me",adminOnly,adminInfo);
router.post("/me/",adminOnly,updateAdminInfo);
router.get("/signout/",adminOnly,adminSignout);

router.get('/verify', 
  adminOnly, 
  (req, res) => {
    res.json({ 
      authenticated: true, 
      user: {
        id: req.user.id,
        email: req.user.email,
        role: req.user.role,
        name: req.user.name
      }
    });
  }
);


module.exports = router;
