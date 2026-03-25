import { Router } from "express";
import {
  getAnalytics,
  ingestTransaction,
  listTransactions
} from "../controllers/transactionController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/ingest", protect, authorize("merchant", "admin"), ingestTransaction);
router.get("/", protect, authorize("merchant", "admin"), listTransactions);
router.get("/analytics", protect, authorize("merchant", "admin"), getAnalytics);

export default router;
