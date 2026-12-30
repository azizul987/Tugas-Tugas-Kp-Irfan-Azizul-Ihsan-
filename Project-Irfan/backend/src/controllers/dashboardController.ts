import { Request, Response } from "express";
import pool from "../config/db";

export async function getAdminDashboard(req: Request, res: Response) {
    try {
        const yearParam = typeof req.query.year === "string" ? parseInt(req.query.year, 10) : NaN;
        const year = !isNaN(yearParam) ? yearParam : new Date().getFullYear();

        const summaryResult = await pool.query(`
            SELECT
                (SELECT COUNT(*)::int FROM users WHERE role = 'Member') AS total_members,
                (SELECT COUNT(*)::int FROM registrations WHERE status = 'Active') AS active_memberships,
                (SELECT COUNT(*)::int FROM registrations WHERE status = 'Expired') AS expired_memberships,
                (SELECT COUNT(*)::int FROM packages WHERE status = 'Active') AS active_packages,
                (SELECT COALESCE(SUM(amount), 0)::numeric FROM payments WHERE payment_status = 'Lunas' AND DATE(payment_date) = CURRENT_DATE) AS income_today,
                (SELECT COALESCE(SUM(amount), 0)::numeric FROM payments WHERE payment_status = 'Lunas' AND DATE_TRUNC('month', payment_date) = DATE_TRUNC('month', CURRENT_DATE)) AS income_this_month
        `);

        const s = summaryResult.rows[0];
        const summary = {
            total_members: s.total_members,
            active_memberships: s.active_memberships,
            expired_memberships: s.expired_memberships,
            active_packages: s.active_packages,
            income_today: Number(s.income_today),
            income_this_month: Number(s.income_this_month),
        };

        const pendingResult = await pool.query(`
            SELECT
                pay.id_payment,
                u.name AS member_name,
                p.name AS package_name,
                pay.amount,
                pay.payment_date
            FROM payments pay
            JOIN registrations r ON r.id_registration = pay.id_registration
            JOIN users u ON u.id_user = r.id_user
            JOIN packages p ON p.id_package = r.id_package
            WHERE pay.payment_status = 'Belum Lunas'
            ORDER BY pay.payment_date DESC
            LIMIT 5
        `);

        const revenueResult = await pool.query(
            `SELECT
                q.quarter_num,
                CASE q.quarter_num
                    WHEN 1 THEN 'Jan - Mar'
                    WHEN 2 THEN 'Apr - Jun'
                    WHEN 3 THEN 'Jul - Sep'
                    WHEN 4 THEN 'Okt - Des'
                END AS label,
                COALESCE(SUM(pay.amount), 0)::numeric AS total
            FROM generate_series(1, 4) AS q(quarter_num)
            LEFT JOIN payments pay
                ON EXTRACT(YEAR FROM pay.payment_date) = $1
                AND EXTRACT(QUARTER FROM pay.payment_date) = q.quarter_num
                AND pay.payment_status = 'Lunas'
            GROUP BY q.quarter_num
            ORDER BY q.quarter_num ASC`,
            [year]
        );

        const growthResult = await pool.query(
            `SELECT
                q.quarter_num,
                CASE q.quarter_num
                    WHEN 1 THEN 'Jan - Mar'
                    WHEN 2 THEN 'Apr - Jun'
                    WHEN 3 THEN 'Jul - Sep'
                    WHEN 4 THEN 'Okt - Des'
                END AS label,
                COUNT(u.id_user)::int AS total
            FROM generate_series(1, 4) AS q(quarter_num)
            LEFT JOIN users u
                ON EXTRACT(YEAR FROM u.created_at) = $1
                AND EXTRACT(QUARTER FROM u.created_at) = q.quarter_num
                AND u.role = 'Member'
            GROUP BY q.quarter_num
            ORDER BY q.quarter_num ASC`,
            [year]
        );

        return res.json({
            year,
            summary,
            pendingPayments: pendingResult.rows,
            chartData: {
                revenue: {
                    labels: revenueResult.rows.map((row: any) => row.label),
                    data: revenueResult.rows.map((row: any) => Number(row.total)),
                },
                memberGrowth: {
                    labels: growthResult.rows.map((row: any) => row.label),
                    data: growthResult.rows.map((row: any) => Number(row.total)),
                },
            },
        });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function getMemberDashboard(req: Request, res: Response) {
    try {
        const idUser = req.user?.id_user;

        const activeResult = await pool.query(
            `SELECT
                r.id_registration,
                r.start_date,
                r.expiry_date,
                r.status,
                GREATEST((r.expiry_date - CURRENT_DATE)::int, 0) AS days_remaining,
                p.id_package,
                p.name AS package_name,
                p.price,
                p.day_duration
            FROM registrations r
            JOIN packages p ON p.id_package = r.id_package
            WHERE r.id_user = $1 AND r.status = 'Active'
            ORDER BY r.registration_date DESC
            LIMIT 1`,
            [idUser]
        );

        const activeMembership = activeResult.rows.length > 0 ? activeResult.rows[0] : null;
        const daysRemaining = activeMembership ? activeMembership.days_remaining : 0;

        const pendingResult = await pool.query(
            `SELECT
                r.id_registration,
                r.registration_date,
                r.status,
                p.name AS package_name,
                pay.id_payment,
                pay.amount,
                pay.payment_method,
                pay.payment_status
            FROM registrations r
            JOIN packages p ON p.id_package = r.id_package
            JOIN payments pay ON pay.id_registration = r.id_registration
            WHERE r.id_user = $1 AND r.status = 'Pending'
            ORDER BY r.registration_date DESC
            LIMIT 1`,
            [idUser]
        );

        const pendingMembership = pendingResult.rows.length > 0 ? pendingResult.rows[0] : null;

        const recentPaymentsResult = await pool.query(
            `SELECT
                pay.id_payment,
                pay.payment_date,
                pay.payment_method,
                pay.payment_status,
                pay.amount,
                p.name AS package_name,
                r.expiry_date
            FROM payments pay
            JOIN registrations r ON r.id_registration = pay.id_registration
            JOIN packages p ON p.id_package = r.id_package
            WHERE r.id_user = $1
            ORDER BY pay.payment_date DESC
            LIMIT 5`,
            [idUser]
        );

        return res.json({
            activeMembership,
            pendingMembership,
            daysRemaining,
            recentPayments: recentPaymentsResult.rows,
        });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}
