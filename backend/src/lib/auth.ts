import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";

export type AuthUserPayload = {
  sub: string;
  email: string;
  role: "ADMIN" | "CUSTOMER";
  fullName: string;
};

export interface AuthedRequest extends Request {
  user?: AuthUserPayload;
}

export class AuthService {
  private readonly jwtSecret: string;
  private readonly jwtExpiresIn: jwt.SignOptions["expiresIn"];

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || "dev-robotech-secret-change-me";
    this.jwtExpiresIn = (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"];
  }

  public signToken(payload: AuthUserPayload): string {
    return jwt.sign(payload, this.jwtSecret, { expiresIn: this.jwtExpiresIn });
  }

  public verifyToken(token: string): AuthUserPayload {
    return jwt.verify(token, this.jwtSecret) as AuthUserPayload;
  }

  public requireAuth = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    try {
      const token = header.slice(7);
      req.user = this.verifyToken(token);
      next();
    } catch {
      res.status(401).json({ error: "Invalid or expired token" });
    }
  };

  public requireAdmin = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    this.requireAuth(req, res, () => {
      if (req.user?.role !== "ADMIN") {
        res.status(403).json({ error: "Admin access required" });
        return;
      }
      next();
    });
  };

  public optionalAuth = (req: AuthedRequest, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) {
      try {
        req.user = this.verifyToken(header.slice(7));
      } catch {
        // Ignore invalid token for optional auth routes
      }
    }
    next();
  };
}

export const authService = new AuthService();
