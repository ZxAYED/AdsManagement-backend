import type { Secret } from "jsonwebtoken";
import prisma from "../shared/prisma";
import { jwtHelpers } from "./jwtHelpers";
import { resolveAccountSession } from "./accountSessionPolicy";

export const loadAccountSession = (token: string, secret: Secret) =>
  resolveAccountSession(jwtHelpers.verifyToken(token, secret), (id) =>
    prisma.user.findUnique({
      where: { id },
      select: {
        id: true, email: true, role: true, status: true, is_verified: true,
        sessionVersion: true, first_name: true, last_name: true,
        organisation_role: true, organisation_name: true, phone: true,
      },
    }),
  );
