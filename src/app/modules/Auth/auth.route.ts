import express from "express";
import { UserController } from "./auth.controller";
import { EmailChangeController } from "./emailChange.controller";
import RoleValidation from "../../middlewares/RoleValidation";
import { USER_ROLE } from "@prisma/client";
import { upload } from "../../middlewares/upload";

const router = express.Router();

router.post("/create-user",upload.single("file"), UserController.createUser);
router.post("/resend-otp", UserController.resendOtp);
router.post("/verify-otp", UserController.verifyOtp);
router.post("/login", UserController.loginUser);
router.post("/refresh-token", UserController.refreshToken);
router.post("/logout-all", RoleValidation(USER_ROLE.customer, USER_ROLE.admin), UserController.logoutAll);
router.post("/reset-password", UserController.resetPassword);
router.post("/email-change/request", RoleValidation(USER_ROLE.customer, USER_ROLE.admin), EmailChangeController.request);
router.post("/email-change/confirm", RoleValidation(USER_ROLE.customer, USER_ROLE.admin), EmailChangeController.confirm);
router.post("/request-reset-password", UserController.requestPasswordReset);
router.post(
  "/change-password",
  RoleValidation(USER_ROLE.customer, USER_ROLE.admin),
  UserController.changePassword
);

export const AuthRoutes = router;
