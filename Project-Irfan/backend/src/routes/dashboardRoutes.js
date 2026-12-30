const express = require("express");
const router = express.Router();
const {getAdminDashboard} = require("../controllers/dashboardController");
const {authenticateToken, requireRole} = require("../middlewares/authMiddleware");

router.get("/admin/dashboard", authenticateToken, requireRole("Admin"), getAdminDashboard);

module.exports = router;