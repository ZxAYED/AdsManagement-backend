import type { NextFunction, Request, Response } from "express";
import type { Secret } from "jsonwebtoken";
import config from "../../config";
import { loadAccountSession } from "../../helpers/accountSession";
import { hasAllowedRole } from "../../helpers/accountSessionPolicy";

const RoleValidation = (...roles: string[]) => {
  return async (
    req: Request & { user?: any },
    res: Response,
    next: NextFunction,
  ) => {
    let account;
    try {
      const authorization = req.headers.authorization;
      const token = authorization?.replace(/^Bearer\s+/i, "");
      account = token
        ? await loadAccountSession(token, config.jwt.access_token_secret as Secret)
        : null;
    } catch {
      account = null;
    }

    if (!account) {
      res.status(401).json({ success: false, message: "Unauthorized access!" });
      return;
    }
    if (!hasAllowedRole(account, roles)) {
      res.status(403).json({ success: false, message: "Forbidden! You don't have access." });
      return;
    }

    req.user = { id: account.id, email: account.email, role: account.role, sessionVersion: account.sessionVersion };
    next();
  };
};

export default RoleValidation;
