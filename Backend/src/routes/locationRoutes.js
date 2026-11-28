import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import asyncHandler from "../middleware/asyncHandler.js";
import { search } from "../controllers/locationController.js";

const router = Router();
router.use(authMiddleware);
router.get("/", asyncHandler(search));
export default router;
