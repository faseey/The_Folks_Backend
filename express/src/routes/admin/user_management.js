const express = require("express");
const router = express.Router();
const {getAllUsers, getUserById} = require("../../controllers/admin/user_management")



router.get('/all' ,getAllUsers);
router.get('/:user_id' ,getUserById);

module.exports = router