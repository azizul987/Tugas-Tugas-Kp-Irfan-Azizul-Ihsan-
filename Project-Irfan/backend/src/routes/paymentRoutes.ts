import express from "express";
import {
    checkout,
    getMemberPayments,
    getAllPayments,
    confirmPayment,
} from "../controllers/paymentController";
import { authenticateToken, requireRole } from "../middlewares/authMiddleware";

const router = express.Router();

router.post("/member/checkout", authenticateToken, requireRole("Member"), checkout);
router.get("/member/payments", authenticateToken, requireRole("Member"), getMemberPayments);

router.get("/admin/payments", authenticateToken, requireRole("Admin"), getAllPayments);
router.post("/admin/payments/:id/confirm", authenticateToken, requireRole("Admin"), confirmPayment);

export default router;
