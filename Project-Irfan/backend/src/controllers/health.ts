import { Request, Response } from "express";
import pool from "../config/db";

export async function testHealth(req: Request, res: Response) {
    try {
        const result = await pool.query("SELECT NOW() AS server_time");
        return res.json({
            status: "success",
            database: "connected",
            server_time: result.rows[0].server_time,
        });
    } catch (error: any) {
        return res.status(500).json({
            status: "error",
            database: "disconnected",
            error: error.message,
        });
    }
}