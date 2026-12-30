import express from "express";
import { getAdminDashboard } from "../controllers/dashboardController";
import { getMemberDashboard } from "../controllers/dashboardController";
import { authenticateToken, requireRole } from "../middlewares/authMiddleware";

const router = express.Router();

router.get("/admin/dashboard", authenticateToken, requireRole("Admin"), getAdminDashboard);
router.get("/member/dashboard", authenticateToken, requireRole("Member"), getMemberDashboard);

export default router;
