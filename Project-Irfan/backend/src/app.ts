import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";

import authRoutes from "./routes/authRoutes";
import packageRoutes from "./routes/packageRoutes";
import memberRoutes from "./routes/memberRoutes";
import paymentRoutes from "./routes/paymentRoutes";
import dashboardRoutes from "./routes/dashboardRoutes";
import healthRoutes from "./routes/healthRoutes";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use("/api", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api", packageRoutes);
app.use("/api", memberRoutes);
app.use("/api", paymentRoutes);
app.use("/api", dashboardRoutes);


app.get("/", (req: Request, res: Response) => {
    res.send({ message: "Gymku is running" });
});

app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
});
