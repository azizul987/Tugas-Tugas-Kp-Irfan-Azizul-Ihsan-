const express = require("express");
const router = express.Router();
const {checkout, getMemberPayments, getAllPayments, confirmPayment} = require("../controllers/paymentController");
const {authenticateToken, requireRole} = require("../middlewares/authMiddleware");

router.post("/member/checkout", authenticateToken, requireRole("Member"), checkout);
router.get("/member/payments", authenticateToken, requireRole("Member"), getMemberPayments);

router.get("/admin/payments", authenticateToken, requireRole("Admin"), getAllPayments);
router.post("/admin/payments/:id/confirm", authenticateToken, requireRole("Admin"), confirmPayment);

module.exports = router;