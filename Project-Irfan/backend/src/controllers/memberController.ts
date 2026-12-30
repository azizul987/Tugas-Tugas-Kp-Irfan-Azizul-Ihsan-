import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import pool from "../config/db";

export async function getAllMember(req: Request, res: Response) {
    try {
        const result = await pool.query(`
            SELECT
                u.id_user,
                u.name AS member_name,
                u.email,
                u.gender,
                u.created_at AS joined_at,
                r.id_registration,
                r.registration_date,
                r.start_date,
                r.expiry_date,
                r.status,
                p.id_package,
                p.name AS package_name,
                p.price,
                p.day_duration
            FROM users u
            LEFT JOIN LATERAL (
                SELECT * FROM registrations
                WHERE id_user = u.id_user
                ORDER BY registration_date DESC
                LIMIT 1
            ) r ON true
            LEFT JOIN packages p ON p.id_package = r.id_package
            WHERE u.role = 'Member'
            ORDER BY u.created_at DESC
        `);
        return res.json({ members: result.rows });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function createMember(req: Request, res: Response) {
    try {
        const { name, email, gender, password, password_confirmation } = req.body;

        if (!name || !email || !gender || !password || !password_confirmation) {
            return res.status(400).json({ message: "Semua field harus diisi" });
        }
        if (gender !== "Laki-Laki" && gender !== "Laki-laki" && gender !== "Perempuan") {
            return res.status(400).json({ message: "Jenis kelamin tidak valid" });
        }
        if (password.length < 8) {
            return res.status(400).json({ message: "Password minimal 8 karakter" });
        }
        if (password !== password_confirmation) {
            return res.status(400).json({ message: "Password dan konfirmasi password berbeda" });
        }

        const existing = await pool.query("SELECT id_user FROM users WHERE email = $1", [email]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ message: "Email telah terdaftar" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const result = await pool.query(
            `INSERT INTO users (name, email, gender, password, role)
                VALUES ($1, $2, $3, $4, 'Member')
                RETURNING id_user, name, email, gender, role, created_at`,
            [name, email, gender, hashedPassword]
        );

        return res.status(201).json({
            message: "Member berhasil didaftarkan.",
            member: result.rows[0],
        });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}
