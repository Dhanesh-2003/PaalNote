import path from "path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import morgan from "morgan";

import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import authRoutes from "./modules/auth/auth.routes.js";
import milkmanRoutes from "./modules/milkmen/milkman.routes.js";
import farmerRoutes from "./modules/farmers/farmer.routes.js";
import milkPriceRoutes from "./modules/milk-prices/milkPrice.routes.js";
import milkRecordRoutes from "./modules/milkrecords/milkRecord.routes.js";
import animalRoutes from "./modules/animals/animal.routes.js";
import ocrRoutes from "./modules/ocrmodule/ocr.routes.js";
import reconciliationRoutes from "./modules/reconciliation/reconciliation.routes.js";
import advanceRoutes from "./modules/advances/advance.routes.js";
import billingRoutes from "./modules/billing/billing.routes.js";
import paymentRoutes from "./modules/payments/payment.routes.js";
import requestRoutes from "./modules/requests/request.routes.js";
import expenseRoutes from "./modules/expenses/expense.routes.js";
import reportRoutes from "./modules/reports/report.routes.js";
import notificationRoutes from "./modules/notifications/notification.routes.js";
import supportRoutes from "./modules/support/support.routes.js";
import { authenticate } from "./middlewares/authenticate.js";
import { uploadOcrImageMemory } from "./middlewares/upload.js";
import { extractTableBatchController, extractTableController } from "./modules/ocrmodule/ocr.controller.js";




const app = express();
app.set("etag", false);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(compression());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));

app.use("/api/v1", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

app.use((req, res, next) => {
  res.setTimeout(30000);
  next();
});

app.use("/uploads", express.static(path.resolve(process.cwd(), "storage", "uploads")));

app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Paal Note API is running",
    environment: env.NODE_ENV,
  });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/milkmen", milkmanRoutes);
app.use("/api/v1/farmers", farmerRoutes);
app.use("/api/v1/milk-prices", milkPriceRoutes);
app.use("/api/v1/milk-records", milkRecordRoutes);
app.use("/api/v1/animals", animalRoutes);
app.use("/api/v1/ocr", ocrRoutes);
app.use("/api/v1/reconciliation", reconciliationRoutes);
app.use("/api/v1/advances", advanceRoutes);
app.use("/api/v1/billing", billingRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/requests", requestRoutes);
app.use("/api/v1/expenses", expenseRoutes);
app.use("/api/v1/reports", reportRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/support", supportRoutes);
app.post("/api/extract-table", authenticate, uploadOcrImageMemory.single("image"), extractTableController);
app.post("/api/extract-table-batch", authenticate, uploadOcrImageMemory.array("images", 10), extractTableBatchController);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
