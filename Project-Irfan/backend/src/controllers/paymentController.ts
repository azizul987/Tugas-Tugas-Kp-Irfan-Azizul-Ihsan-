import { Request, Response } from "express";
import pool from "../config/db";

const VALID_METHODS = ["Transfer Bank", "Tunai", "QRIS", "E-Wallet"];

function getPaymentInstructions(method: string, amount: number, regId: string | number) {
    const numericAmount = Number(amount);
    const formattedAmount = "Rp " + numericAmount.toLocaleString("id-ID");
    const orderId = "#REG-" + String(regId).padStart(5, "0");

    if (method === "Transfer Bank") {
        const vaNumber = "8801" + String(regId).padStart(10, "0");
        return {
            type: "virtual_account",
            title: "Pembayaran Virtual Account Bank",
            status_label: "Menunggu Pembayaran",
            order_id: orderId,
            bank_name: "BCA Virtual Account",
            virtual_account: vaNumber,
            amount: numericAmount,
            formatted_amount: formattedAmount,
            expires_in_minutes: 60,
            steps: [
                "Buka aplikasi M-Banking Anda atau klik tombol lanjutkan ke aplikasi bank.",
                `Pilih menu Virtual Account dan masukkan nomor VA: ${vaNumber}.`,
                `Periksa nominal tagihan sebesar ${formattedAmount}, lalu konfirmasi pembayaran.`,
                "Status akan otomatis berubah menjadi Terverifikasi setelah dikonfirmasi admin.",
            ],
        };
    }

    if (method === "E-Wallet") {
        return {
            type: "ewallet_redirect",
            title: "Pembayaran E-Wallet",
            status_label: "Menunggu Pembayaran",
            order_id: orderId,
            providers: ["GoPay", "OVO", "DANA", "ShopeePay"],
            amount: numericAmount,
            formatted_amount: formattedAmount,
            expires_in_minutes: 15,
            steps: [
                "Pilih aplikasi E-Wallet Anda lalu klik Bayar Sekarang untuk membuka aplikasi.",
                `Konfirmasi pembayaran ke Gymku Official sebesar ${formattedAmount}.`,
                "Kembali ke halaman ini â€” status akan berubah menjadi Terverifikasi setelah dikonfirmasi admin.",
            ],
        };
    }

    if (method === "QRIS") {
        return {
            type: "qris",
            title: "Pembayaran QRIS",
            status_label: "Menunggu Pembayaran",
            order_id: orderId,
            qr_payload: `GYMKU-QRIS|${orderId}|${numericAmount}`,
            amount: numericAmount,
            formatted_amount: formattedAmount,
            expires_in_minutes: 15,
            steps: [
                "Buka aplikasi M-Banking atau E-Wallet yang mendukung QRIS.",
                "Pindai kode QR yang tampil di layar ini.",
                `Pastikan nominal ${formattedAmount} sudah sesuai, lalu selesaikan pembayaran.`,
            ],
        };
    }

    if (method === "Tunai") {
        return {
            type: "cash_counter",
            title: "Pembayaran Tunai di Resepsionis",
            status_label: "Menunggu Pembayaran di Resepsionis",
            order_id: orderId,
            qr_payload: `GYMKU-CASH|${orderId}`,
            amount: numericAmount,
            formatted_amount: formattedAmount,
            steps: [
                "Kunjungi meja resepsionis Gymku.",
                `Tunjukkan Order ID (${orderId}) atau kode QR di layar kepada petugas.`,
                `Lakukan pembayaran tunai sebesar ${formattedAmount} untuk mengaktifkan membership.`,
            ],
        };
    }

    return null;
}

export async function checkout(req: Request, res: Response) {
    const client = await pool.connect();

    try {
        const idUser = req.user?.id_user;
        const { id_package, quantity, start_date, payment_method } = req.body;

        if (!id_package || !quantity || !start_date || !payment_method) {
            return res.status(400).json({ message: "Semua field harus diisi" });
        }
        if (VALID_METHODS.indexOf(payment_method) === -1) {
            return res.status(400).json({ message: "Metode pembayaran tidak valid." });
        }

        const qty = quantity !== undefined ? parseInt(quantity, 10) : 1;
        if (isNaN(qty) || qty < 1) {
            return res.status(400).json({ message: "Quantity minimal 1." });
        }

        const activeCheck = await client.query(
            "SELECT id_registration FROM registrations WHERE id_user = $1 AND status = 'Active'",
            [idUser]
        );
        if (activeCheck.rows.length > 0) {
            return res.status(400).json({
                message: "Kamu masih memiliki membership aktif. Tunggu hingga masa aktif habis.",
            });
        }

        const pkgResult = await client.query(
            "SELECT * FROM packages WHERE id_package = $1 AND status = 'Active'",
            [id_package]
        );
        if (pkgResult.rows.length === 0) {
            return res.status(404).json({ message: "Paket tidak ditemukan." });
        }

        const pkg = pkgResult.rows[0];
        const totalDays = Number(pkg.day_duration) * qty;
        const totalPrice = Number(pkg.price) * qty;

        await client.query("BEGIN");

        const regResult = await client.query(
            `INSERT INTO registrations (id_user, id_package, start_date, expiry_date, status)
              VALUES ($1, $2, $3::date, ($3::date + ($4 || ' days')::interval)::date, 'Pending')
              RETURNING *`,
            [idUser, pkg.id_package, start_date, totalDays]
        );

        const registration = regResult.rows[0];

        const payResult = await client.query(
            `INSERT INTO payments (id_registration, payment_method, payment_status, amount)
              VALUES ($1, $2, 'Belum Lunas', $3)
              RETURNING *`,
            [registration.id_registration, payment_method, totalPrice]
        );

        await client.query("COMMIT");

        const payment = payResult.rows[0];
        const instructions = getPaymentInstructions(
            payment_method,
            totalPrice,
            registration.id_registration
        );

        return res.status(201).json({
            message: "Pendaftaran berhasil! Silahkan selesaikan pembayaran.",
            registration,
            payment,
            package_name: pkg.name,
            total_days: totalDays,
            instructions,
        });
    } catch (error: any) {
        await client.query("ROLLBACK");
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    } finally {
        client.release();
    }
}

export async function getMemberPayments(req: Request, res: Response) {
    try {
        const idUser = req.user?.id_user;

        const result = await pool.query(
            `SELECT
                  pay.id_payment,
                  pay.payment_date,
                  pay.payment_method,
                  pay.payment_status,
                  pay.amount,
                  r.id_registration,
                  r.start_date,
                  r.expiry_date,
                  r.status AS registration_status,
                  p.name AS package_name
              FROM payments pay
              JOIN registrations r ON r.id_registration = pay.id_registration
              JOIN packages p ON p.id_package = r.id_package
              WHERE r.id_user = $1
              ORDER BY pay.payment_date DESC`,
            [idUser]
        );

        return res.json({ payments: result.rows });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function getAllPayments(req: Request, res: Response) {
    try {
        const paymentsResult = await pool.query(`
            SELECT
                pay.id_payment,
                u.name AS member_name,
                u.email AS member_email,
                p.name AS package_name,
                pay.amount,
                pay.payment_date,
                pay.payment_method,
                pay.payment_status,
                pay.id_registration,
                r.status AS registration_status
            FROM payments pay
            JOIN registrations r ON r.id_registration = pay.id_registration
            JOIN users u ON u.id_user = r.id_user
            JOIN packages p ON p.id_package = r.id_package
            ORDER BY pay.payment_date DESC
        `);

        const monthlyResult = await pool.query(`
            SELECT
                TO_CHAR(DATE_TRUNC('month', payment_date), 'Mon YYYY') AS month_label,
                DATE_TRUNC('month', payment_date) AS month_sort,
                COALESCE(SUM(amount), 0)::numeric AS total
            FROM payments
            WHERE payment_status = 'Lunas'
                AND payment_date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '11 months'
            GROUP BY month_label, month_sort
            ORDER BY month_sort ASC
        `);

        const methodResult = await pool.query(`
            SELECT
                payment_method,
                COUNT(*)::int AS count,
                COALESCE(SUM(amount), 0)::numeric AS total
            FROM payments
            WHERE payment_status = 'Lunas'
            GROUP BY payment_method
            ORDER BY total DESC
        `);

        return res.json({
            payments: paymentsResult.rows,
            chartData: {
                monthlyRevenue: {
                    labels: monthlyResult.rows.map((row: any) => row.month_label),
                    data: monthlyResult.rows.map((row: any) => Number(row.total)),
                },
                paymentMethods: {
                    labels: methodResult.rows.map((row: any) => row.payment_method),
                    data: methodResult.rows.map((row: any) => Number(row.total)),
                    counts: methodResult.rows.map((row: any) => row.count),
                },
            },
        });
    } catch (error: any) {
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    }
}

export async function confirmPayment(req: Request, res: Response) {
    const client = await pool.connect();

    try {
        const { id } = req.params;
        await client.query("BEGIN");

        const payCheck = await client.query("SELECT * FROM payments WHERE id_payment = $1", [id]);
        if (payCheck.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ message: "Data pembayaran tidak ditemukan." });
        }

        const existingPayment = payCheck.rows[0];
        if (existingPayment.payment_status === "Lunas") {
            await client.query("ROLLBACK");
            return res.status(400).json({ message: "Pembayaran telah berstatus lunas." });
        }

        const updatedPay = await client.query(
            `UPDATE payments
              SET payment_status = 'Lunas'
              WHERE id_payment = $1
              RETURNING *`,
            [id]
        );

        const updatedReg = await client.query(
            `UPDATE registrations
              SET status = 'Active'
              WHERE id_registration = $1
              RETURNING *`,
            [existingPayment.id_registration]
        );

        await client.query("COMMIT");

        return res.json({
            message: "Pembayaran berhasil dikonfirmasi dan membership diaktifkan.",
            payment: updatedPay.rows[0],
            registration: updatedReg.rows[0],
        });
    } catch (error: any) {
        await client.query("ROLLBACK");
        return res.status(500).json({ message: "Terjadi kesalahan server", error: error.message });
    } finally {
        client.release();
    }
}
