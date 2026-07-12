import { Router } from "express";
import { healthcheckup } from "../controllers/controller.healthcheck.js";
const router = Router();
router.route("/").get(healthcheckup)
export default router

