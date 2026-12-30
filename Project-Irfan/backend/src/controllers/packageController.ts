import { Request, Response } from "express";
import pool from "../config/db";

export async function getActivePackages(req: Request, res: Response) {
    try {
        const result = await pool.query(
            "SELECT * FROM packages WHERE status = 'Active' ORDER BY day_duration ASC"
        );
        return res.json({ packages: result.rows });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function getAllPackages(req: Request, res: Response) {
    try {
        const result = await pool.query("SELECT * FROM packages ORDER BY day_duration ASC");
        return res.json({ packages: result.rows });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function createPackage(req: Request, res: Response) {
    try {
        const { name, price, day_duration, status } = req.body;

        if (!name || price === undefined || day_duration === undefined || !status) {
            return res.status(400).json({ message: "Semua field wajib diisi" });
        }
        if (isNaN(Number(price)) || Number(price) < 0) {
            return res.status(400).json({ message: "Harga harus berupa angka positif" });
        }
        if (!Number.isInteger(Number(day_duration)) || Number(day_duration) <= 0) {
            return res.status(400).json({ message: "Durasi minimal 1 hari" });
        }
        if (status !== "Active" && status !== "Inactive") {
            return res.status(400).json({ message: "Status tidak valid" });
        }

        const result = await pool.query(
            `INSERT INTO packages (name, price, day_duration, status)
                VALUES ($1, $2, $3, $4)
              RETURNING *`,
            [name, Number(price), Number(day_duration), status]
        );

        return res.status(201).json({
            message: "Paket membership berhasil ditambahkan",
            package: result.rows[0],
        });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function updatePackage(req: Request, res: Response) {
    try {
        const { id } = req.params;
        const { name, price, day_duration, status } = req.body;

        const existing = await pool.query("SELECT * FROM packages WHERE id_package = $1", [id]);
        if (existing.rows.length === 0) {
            return res.status(404).json({ message: "Paket tidak ditemukan" });
        }
        if (!name || price === undefined || day_duration === undefined || !status) {
            return res.status(400).json({ message: "Semua field harus diisi" });
        }
        if (isNaN(Number(price)) || Number(price) < 0) {
            return res.status(400).json({ message: "Harga harus berupa angka positif" });
        }
        if (!Number.isInteger(Number(day_duration)) || Number(day_duration) <= 0) {
            return res.status(400).json({ message: "Durasi minimal 1 hari" });
        }
        if (status !== "Active" && status !== "Inactive") {
            return res.status(400).json({ message: "Status tidak valid" });
        }

        const result = await pool.query(
            `UPDATE packages
              SET name = $1,
                      price = $2,
                      day_duration = $3,
                      status = $4,
                      updated_at = CURRENT_TIMESTAMP
              WHERE id_package = $5
              RETURNING *`,
            [name, Number(price), Number(day_duration), status, id]
        );
        return res.json({ message: "Paket berhasil diperbaharui", package: result.rows[0] });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function deletePackage(req: Request, res: Response) {
    try {
        const { id } = req.params;

        const existing = await pool.query("SELECT id_package FROM packages WHERE id_package = $1", [id]);
        if (existing.rows.length === 0) {
            return res.status(404).json({ message: "Paket tidak ditemukan" });
        }

        const usage = await pool.query(
            "SELECT COUNT(*)::int AS total FROM registrations WHERE id_package = $1",
            [id]
        );
        if (usage.rows[0].total > 0) {
            return res.status(400).json({
                message: "Paket tidak bisa dihapus karena masih digunakan oleh member",
            });
        }

        await pool.query("DELETE FROM packages WHERE id_package = $1", [id]);
        return res.json({ message: "Paket berhasil dihapus" });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}
