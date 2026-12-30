import express from "express";
import { getAllMember, createMember } from "../controllers/memberController";
import { authenticateToken, requireRole } from "../middlewares/authMiddleware";

const router = express.Router();

router.get("/admin/members", authenticateToken, requireRole("Admin"), getAllMember);
router.post("/admin/members", authenticateToken, requireRole("Admin"), createMember);

export default router;
