import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import asyncHandler from "../middleware/asyncHandler.js";
import { me, updateMe } from "../controllers/userController.js";

const router = Router();
router.use(authMiddleware);
router.get("/me", me);
router.patch("/me", asyncHandler(updateMe));
export default router;
