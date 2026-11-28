import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import asyncHandler from "../middleware/asyncHandler.js";
import { list, getOne, send, delay, options, markRead } from "../controllers/messageController.js";

const router = Router();
router.use(authMiddleware);
router.get("/", list);
router.post("/", send);
router.get("/options", asyncHandler(options));
router.post("/read", markRead);
router.get("/:id", getOne);
router.post("/:id/delay", delay);
export default router;
