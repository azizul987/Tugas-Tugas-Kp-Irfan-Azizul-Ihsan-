const express = require("express");
const router = express.Router();
const{getAllMember, createMember} = require("../controllers/memberController");
const{authenticateToken, requireRole} = require("../middlewares/authMiddleware");

router.get("/admin/members", authenticateToken, requireRole("Admin"), getAllMember);
router.post("/admin/members", authenticateToken, requireRole("Admin"), createMember);

module.exports = router;