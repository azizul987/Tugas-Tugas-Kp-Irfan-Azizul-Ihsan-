const express = require("express");
const router = express.Router();
const {checkout, getMemberPayments} = require("../controllers/paymentController");
const {authenticateToken, requireRole} = require("../middlewares/authMiddleware");

router.post("/member/checkout", authenticateToken, requireRole("Member"), checkout);
router.get("/member/payments", authenticateToken, requireRole("Member"), getMemberPayments);

module.exports = router;