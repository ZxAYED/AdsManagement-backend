import { USER_STATUS } from "@prisma/client";
import bcrypt from "bcrypt";
import type { Request, Response } from "express";
import status from "http-status";
import {
  digestEmailChangeCode, EMAIL_CHANGE_COOLDOWN_MS, EMAIL_CHANGE_TTL_MS,
  issueEmailChangeCode, normalizeEmailChangeAddress,
} from "../../../helpers/emailChangePolicy";
import catchAsync from "../../../shared/catchAsync";
import prisma from "../../../shared/prisma";
import { sendEmailChangeMail } from "../../../utils/sendEmailChangeMail";
import AppError from "../../Errors/AppError";

type RequestWithAccount = Request & { user?: { id: string; sessionVersion: number } };

function accountScope(req: RequestWithAccount) {
  if (!req.user || !Number.isSafeInteger(req.user.sessionVersion)) {
    throw new AppError(status.UNAUTHORIZED, "Authentication required");
  }
  return {
    id: req.user.id,
    sessionVersion: req.user.sessionVersion,
    status: USER_STATUS.active,
    is_verified: true,
  };
}

const emptyChallenge = { pendingEmail: null, emailChangeDigest: null, emailChangeExpiresAt: null };

const request = catchAsync(async (req: RequestWithAccount, res: Response) => {
  const scope = accountScope(req);
  const target = normalizeEmailChangeAddress(req.body?.email);
  const password = req.body?.currentPassword;
  if (!target || typeof password !== "string" || !password || Buffer.byteLength(password) > 1024) {
    throw new AppError(status.BAD_REQUEST, "Provide a valid new email address and current password");
  }
  const account = await prisma.user.findFirst({
    where: scope,
    select: { email: true, password: true },
  });
  if (!account || target === account.email.toLowerCase()) {
    throw new AppError(status.BAD_REQUEST, "Provide a different email address");
  }

  const now = new Date();
  const reserved = await prisma.user.updateMany({
    where: {
      ...scope,
      email: account.email,
      OR: [
        { emailChangeRequestedAt: null },
        { emailChangeRequestedAt: { lte: new Date(now.getTime() - EMAIL_CHANGE_COOLDOWN_MS) } },
      ],
    },
    data: { emailChangeRequestedAt: now },
  });
  if (!reserved.count) throw new AppError(status.TOO_MANY_REQUESTS, "Try again in a minute");
  if (!(await bcrypt.compare(password, account.password))) {
    throw new AppError(status.FORBIDDEN, "Current password was not accepted");
  }

  const { code, digest } = issueEmailChangeCode();
  const issued = await prisma.user.updateMany({
    where: { ...scope, email: account.email, emailChangeRequestedAt: now },
    data: {
      pendingEmail: target,
      emailChangeDigest: digest,
      emailChangeExpiresAt: new Date(Date.now() + EMAIL_CHANGE_TTL_MS),
    },
  });
  if (!issued.count) throw new AppError(status.CONFLICT, "Request a new verification code");
  try {
    await sendEmailChangeMail(account.email, target, code);
  } catch {
    await prisma.user.updateMany({ where: { id: scope.id, emailChangeDigest: digest }, data: emptyChallenge });
    throw new AppError(status.SERVICE_UNAVAILABLE, "Could not deliver verification email");
  }
  res.status(status.ACCEPTED).end();
});

const confirm = catchAsync(async (req: RequestWithAccount, res: Response) => {
  const scope = accountScope(req);
  const digest = digestEmailChangeCode(req.body?.code);
  const invalid = () => new AppError(status.BAD_REQUEST, "Verification code is invalid or expired");
  if (!digest) throw invalid();
  const pending = await prisma.user.findFirst({
    where: { ...scope, emailChangeDigest: digest, emailChangeExpiresAt: { gt: new Date() } },
    select: { email: true, pendingEmail: true },
  });
  if (!pending?.pendingEmail) throw invalid();

  let count: number;
  try {
    ({ count } = await prisma.user.updateMany({
      where: {
        ...scope, email: pending.email, pendingEmail: pending.pendingEmail,
        emailChangeDigest: digest, emailChangeExpiresAt: { gt: new Date() },
      },
      data: {
        ...emptyChallenge, email: pending.pendingEmail,
        password_reset_otp: null, password_reset_expires: null,
        sessionVersion: { increment: 1 },
      },
    }));
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new AppError(status.CONFLICT, "This email change could not be completed");
    }
    throw error;
  }
  if (!count) throw invalid();
  res.clearCookie("refreshToken", { httpOnly: true, secure: process.env.NODE_ENV === "production" });
  res.status(status.NO_CONTENT).end();
});

export const EmailChangeController = { request, confirm };
