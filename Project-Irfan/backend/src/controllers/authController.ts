import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt, { SignOptions } from "jsonwebtoken";
import pool from "../config/db";

export async function register(req: Request, res: Response) {
    try {
        const { name, email, gender, password, password_confirmation } = req.body;

        if (!name || !email || !gender || !password || !password_confirmation) {
            return res.status(400).json({ message: "Semua field harus diisi" });
        }
        if (password.length < 8) {
            return res.status(400).json({ message: "Password minimal 8 karakter" });
        }
        if (password_confirmation !== undefined && password !== password_confirmation) {
            return res.status(400).json({ message: "Konfirmasi Password tidak cocok" });
        }

        const existing = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
        if (existing.rows.length > 0) {
            return res.status(400).json({ message: "Email sudah terdaftar" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const result = await pool.query(
            `INSERT INTO users (name, email, gender, password, role)
                VALUES ($1, $2, $3, $4, 'Member')
                RETURNING id_user, name, email, gender, role, created_at`,
            [name, email, gender, hashedPassword]
        );

        return res.status(201).json({
            message: "Akun berhasil dibuat! Silahkan login",
            user: result.rows[0],
        });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function login(req: Request, res: Response) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Email dan password wajib diisi" });
        }
        if (password.length < 8) {
            return res.status(400).json({ message: "Password minimal 8 karakter" });
        }

        const result = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
        if (result.rows.length === 0) {
            return res.status(401).json({ message: "Email atau password salah." });
        }

        const user = result.rows[0];
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: "Email atau Password salah." });
        }

        const expiresIn = (process.env.JWT_EXPIRES_IN || "1d") as SignOptions["expiresIn"];
        const token = jwt.sign(
            {
                id_user: user.id_user,
                name: user.name,
                email: user.email,
                role: user.role,
            },
            process.env.JWT_SECRET as string,
            { expiresIn }
        );

        return res.json({
            message: "Login berhasil.",
            token,
            user: {
                id_user: user.id_user,
                name: user.name,
                email: user.email,
                role: user.role,
            },
        });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function me(req: Request, res: Response) {
    try {
        const result = await pool.query(
            "SELECT id_user, name, email, gender, role, created_at FROM users WHERE id_user = $1",
            [req.user?.id_user]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "User tidak ditemukan" });
        }

        return res.json({ user: result.rows[0] });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}
