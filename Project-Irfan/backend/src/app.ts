import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";

import pool from "./config/db";
import authRoutes from "./routes/authRoutes";
import packageRoutes from "./routes/packageRoutes";
import memberRoutes from "./routes/memberRoutes";
import paymentRoutes from "./routes/paymentRoutes";
import dashboardRoutes from "./routes/dashboardRoutes";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api", packageRoutes);
app.use("/api", memberRoutes);
app.use("/api", paymentRoutes);
app.use("/api", dashboardRoutes);

app.get("/", (req: Request, res: Response) => {
    res.send({ message: "Gymku is running" });
});

app.get("/api/health", async (req: Request, res: Response) => {
    try {
        const result = await pool.query("SELECT NOW() AS server_time");
        res.json({
            status: "success",
            database: "connected",
            server_time: result.rows[0].server_time,
        });
    } catch (error: any) {
        res.status(500).json({
            status: "error",
            database: "disconnected",
            error: error.message,
        });
    }
});

app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
});
