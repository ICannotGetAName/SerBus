import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { listFriends, requestFriend, answerRequest, removeFriend, withdrawRequest } from "../controllers/friendController.js";

const router = Router();
router.use(authMiddleware);
router.get("/", listFriends);
router.post("/", requestFriend);
router.post("/requests/:userId", answerRequest);
router.delete("/requests/:userId", withdrawRequest);
router.delete("/:userId", removeFriend);
export default router;
