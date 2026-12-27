import type { NextFunction, Request, RequestHandler, Response, Router } from "express";

export interface HttpErrorPayload {
  status: number;
  error: string;
}

/**
 * Translates errors into safe HTTP responses and protects Express 4 handlers
 * against unhandled promise rejections.
 */
export class ErrorHandler {
  public mapErrorToHttp(err: unknown): HttpErrorPayload {
    const e = err as {
      code?: string;
      name?: string;
      status?: number;
      statusCode?: number;
      type?: string;
      message?: string;
      meta?: { target?: string[] | string };
    } | null;

    if (!e) {
      return { status: 500, error: "An unexpected error occurred. Please try again." };
    }

    if (err instanceof SyntaxError && e.type === "entity.parse.failed") {
      return { status: 400, error: "Invalid request data format." };
    }

    if (e.name === "MulterError") {
      if (e.code === "LIMIT_FILE_SIZE") {
        return { status: 413, error: "Image file is too large. Maximum allowed size is 4 MB." };
      }
      return { status: 400, error: e.message || "Invalid file upload." };
    }

    if (e.code === "P2002") {
      const rawTarget = e.meta?.target;
      const target = Array.isArray(rawTarget) ? rawTarget.join(", ") : rawTarget || "field";
      return {
        status: 409,
        error: `A record with this ${target} already exists. Please use a unique value.`,
      };
    }
    if (e.code === "P2003") {
      return {
        status: 400,
        error: "Selected related record does not exist or cannot be referenced.",
      };
    }
    if (e.code === "P2025") {
      return { status: 404, error: "The requested record was not found." };
    }
    if (
      e.code === "P1001" ||
      e.code === "P1002" ||
      e.code === "P1008" ||
      e.code === "P1017" ||
      e.code === "P2024"
    ) {
      return {
        status: 503,
        error: "Database is temporarily unavailable. Please try again in a moment.",
      };
    }

    const explicitStatus = e.status ?? e.statusCode;
    if (typeof explicitStatus === "number" && explicitStatus >= 400 && explicitStatus < 600) {
      return {
        status: explicitStatus,
        error: e.message || "Request could not be completed.",
      };
    }

    if (e.message && /file|image|webp|size|format/i.test(e.message) && e.name !== "PrismaClientKnownRequestError") {
      return { status: 400, error: e.message };
    }

    return {
      status: 500,
      error: "Something went wrong on the server. Please try again in a moment.",
    };
  }

  public asyncHandler(fn: RequestHandler): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = fn(req, res, next) as unknown;
        if (result && typeof (result as Promise<unknown>).catch === "function") {
          (result as Promise<unknown>).catch(next);
        }
      } catch (err) {
        next(err);
      }
    };
  }

  public wrapRouter(router: Router): Router {
    const stack = (router as unknown as {
      stack?: Array<{
        route?: {
          stack?: Array<{ handle: RequestHandler }>;
        };
        handle?: unknown;
      }>;
    }).stack;

    if (!Array.isArray(stack)) return router;

    for (const layer of stack) {
      if (layer.route?.stack) {
        for (const routeLayer of layer.route.stack) {
          if (typeof routeLayer.handle === "function") {
            routeLayer.handle = this.asyncHandler(routeLayer.handle);
          }
        }
      }
    }
    return router;
  }
}

export const errorHandler = new ErrorHandler();
