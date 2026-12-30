import express from "express";
import {
    getActivePackages,
    getAllPackages,
    createPackage,
    updatePackage,
    deletePackage,
} from "../controllers/packageController";
import { authenticateToken, requireRole } from "../middlewares/authMiddleware";

const router = express.Router();

router.get("/packages", getActivePackages);

router.get("/admin/packages", authenticateToken, requireRole("Admin"), getAllPackages);
router.post("/admin/packages", authenticateToken, requireRole("Admin"), createPackage);
router.put("/admin/packages/:id", authenticateToken, requireRole("Admin"), updatePackage);
router.delete("/admin/packages/:id", authenticateToken, requireRole("Admin"), deletePackage);

export default router;
