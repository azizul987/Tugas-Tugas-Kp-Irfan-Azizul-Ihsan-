const express = require("express");
const router = express.Router();
const {getAdminDashboard} = require("../controllers/dashboardController");
const {getMemberDashboard} = require("../controllers/dashboardController");
const {authenticateToken, requireRole} = require("../middlewares/authMiddleware");

router.get("/admin/dashboard", authenticateToken, requireRole("Admin"), getAdminDashboard);
router.get("/member/dashboard", authenticateToken, requireRole("Member"), getMemberDashboard);

module.exports = router;