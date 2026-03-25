import { Router } from "express";
import { downloadFraudReport } from "../controllers/reportController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/fraud", protect, authorize("merchant", "admin"), downloadFraudReport);

export default router;
