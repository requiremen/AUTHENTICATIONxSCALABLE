import { registeruser , loginuser , logoutuser , getcurrnentuser , Verifyemail , resendemail , refreshaccesstoken , forgotpassword , resetpassword , changepassword } from "../controllers/controller.register.js";
import { Router } from "express";
import { validate } from "../middleware/validate-middleware.js";
import { registervalidator } from "../validators/registration-validator.js";
import { loginvalidator } from "../validators/login-validator.js";
import { verifyjwt } from "../middleware/authmiddleware.js";
const router = Router();

// public routes (no login required)
router.route("/register").post(registervalidator(),validate,registeruser);
router.route("/login").post(loginvalidator(),validate,loginuser);
router.route("/refresh-token").post(refreshaccesstoken);
router.route("/verify-email/:emailverificationtoken").get(Verifyemail);
router.route("/forgot-password").post(forgotpassword);
router.route("/reset-password/:resettoken").post(resetpassword);

// protected routes (login required - verifyjwt)
router.route("/logout").post(verifyjwt,logoutuser);
router.route("/current-user").get(verifyjwt,getcurrnentuser);
router.route("/resend-email").post(verifyjwt,resendemail);
router.route("/change-password").post(verifyjwt,changepassword);

export default router