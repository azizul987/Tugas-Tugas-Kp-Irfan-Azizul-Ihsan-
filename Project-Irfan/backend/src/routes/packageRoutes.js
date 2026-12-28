const express = require("express");
const router = express.Router();
const {
    getActivePackages,
    getAllPackages,
    createPackage,
    updatePackage,
    deletePackage,
} = require("../controllers/packageController");
const {authenticateToken, requireRole} = require("../middlewares/authMiddleware")

router.get("/packages", getActivePackages);

router.get("/admin/packages", authenticateToken, requireRole("Admin"), getAllPackages);
router.post("/admin/packages", authenticateToken, requireRole("Admin"), createPackage);
router.put("/admin/packages/:id", authenticateToken, requireRole("Admin"), updatePackage);
router.delete("/admin/packages/:id", authenticateToken, requireRole("Admin"), deletePackage);

module.exports = router;