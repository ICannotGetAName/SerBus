import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { listFriends, addFriend } from "../controllers/friendController.js";

const router = Router();
router.use(authMiddleware);
router.get("/", listFriends);
router.post("/", addFriend);
export default router;
