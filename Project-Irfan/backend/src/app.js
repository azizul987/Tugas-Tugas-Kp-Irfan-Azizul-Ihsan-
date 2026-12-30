const express = require("express");
const cors = require("cors");
require("dotenv").config();

const pool = require("./config/db");

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

const packageRoutes = require("./routes/packageRoutes");
app.use("/api", packageRoutes);

const memberRoutes = require("./routes/memberRoutes");
app.use("/api", memberRoutes);

const paymentRoutes = require("./routes/paymentRoutes");
app.use("/api", paymentRoutes);

const dashboardRoutes = require("./routes/dashboardRoutes");
app.use("/api", dashboardRoutes);

app.get("/", (req, res)=>{
    res.send({message: "Gymku is running"});
});

app.get("/api/health", async (req, res)=>{
    try {
        const result = await pool.query("SELECT NOW() AS server_time");
        res.json({
            status: "success",
            database: "connected",
            server_time: result.rows[0].server_time,
        });
    } catch (error) {
        res.status(500).json({
            status: "error",
            database: "disconnected",
            error: error.message,
        });
    }
})
app.listen(port, ()=>{
    console.log(`Server running on http://localhost:${port}`);
})