import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { JwtUser } from "../types/express";

export function authenticateToken(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers["authorization"];

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Token tidak ditemukan" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as JwtUser;
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ message: "Token tidak valid" });
    }
}

export function requireRole(role: "Admin" | "Member") {
    return function (req: Request, res: Response, next: NextFunction) {
        if (!req.user || req.user.role !== role) {
        return res.status(403).json({ message: "Akses ditolak" });
        }
        next();
    };
}
