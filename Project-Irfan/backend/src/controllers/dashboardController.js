const pool = require("../config/db");

async function getAdminDashboard(req, res) {
    try {
        const year = req.query.year ? parseInt(req.query.year, 10) : new Date().getFullYear();

        const summaryResult = await pool.query(`
            SELECT
                (SELECT COUNT(*)::int FROM users WHERE role ='Member') AS total_members,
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

        const revenueResult = await pool.query(`
            SELECT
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
            ORDER BY q.quarter_num ASC
            `, [year]
        );

        const growthResult = await pool.query(`
            SELECT 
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
            ORDER BY q.quarter_num ASC
            `, [year]
        );

        return res.json({
            year,
            summary,
            pendingPayments:pendingResult.rows,
            chartData: {
                revenue: {
                    labels: revenueResult.rows.map((row) => row.label),
                    data: revenueResult.rows.map((row) => Number(row.total)),
                },
                memberGrowth: {
                    labels: growthResult.rows.map((row) => row.label),
                    data: growthResult.rows.map((row) => Number(row.total)),
                },
            },
        });
    } catch (error) {
        return res.status(500).json({message: "Terjadi kesalahan server", error: error.message});
    }
}

module.exports = {
    getAdminDashboard,
}