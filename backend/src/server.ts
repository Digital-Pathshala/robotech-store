import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { authController } from "./routes/auth.js";
import { catalogController } from "./routes/catalog.js";
import { orderController } from "./routes/orders.js";
import { cmsController } from "./routes/cms.js";
import { userController } from "./routes/users.js";
import { cartController } from "./routes/cart.js";
import { trashController } from "./routes/trash.js";
import { errorHandler } from "./lib/async-handler.js";

export class AppServer {
  public readonly app = express();
  private readonly port: number;
  private readonly corsOrigin: string;

  constructor() {
    this.port = Number(process.env.PORT || 4000);
    this.corsOrigin = process.env.CORS_ORIGIN || "http://localhost:3000";
    this.configureMiddleware();
    this.registerRoutes();
    this.configureErrorHandling();
    this.registerProcessSafetyNets();
  }

  private configureMiddleware(): void {
    this.app.use(cors({ origin: this.corsOrigin, credentials: true }));
    this.app.use(express.json({ limit: "2mb" }));
  }

  private registerRoutes(): void {
    this.app.get("/api/health", (_req: Request, res: Response) => {
      res.json({ status: "ok", service: "robotech-store-api" });
    });

    this.app.use("/api/auth", errorHandler.wrapRouter(authController.router));
    this.app.use("/api/catalog", errorHandler.wrapRouter(catalogController.router));
    this.app.use("/api/commerce", errorHandler.wrapRouter(orderController.router));
    this.app.use("/api/cart", errorHandler.wrapRouter(cartController.router));
    this.app.use("/api/users", errorHandler.wrapRouter(userController.router));
    this.app.use("/api/trash", errorHandler.wrapRouter(trashController.router));
    this.app.use("/api", errorHandler.wrapRouter(cmsController.router));

    this.app.use("/api", (_req: Request, res: Response) => {
      res.status(404).json({ error: "API endpoint not found." });
    });
  }

  private configureErrorHandling(): void {
    this.app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
      const { status, error } = errorHandler.mapErrorToHttp(err);
      if (status >= 500) {
        console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err);
      }
      if (res.headersSent) return;
      res.status(status).json({ error });
    });
  }

  private registerProcessSafetyNets(): void {
    process.on("unhandledRejection", (reason) => {
      console.error("[API UnhandledRejection]:", reason);
    });

    process.on("uncaughtException", (err) => {
      console.error("[API UncaughtException]:", err);
    });
  }

  public start(): void {
    this.app.listen(this.port, () => {
      console.log(`Robotech Store API running on http://localhost:${this.port}`);
    });
  }
}

const server = new AppServer();
server.start();
