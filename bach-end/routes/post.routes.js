import express from "express";
import {
  createPost,
  getPostUser,
  getPostById,
  deletePostById,
  addComment,
  getCommentsForItem,
  likePost,
  toggleCommentLike,
} from "../controllers/post.controller.js";
import {
  verifyToken,
  optionalVerifyToken,
} from "../middlewares/auth.middleware.js";
import upload from "../helper/cloudinary.js";

const router = express.Router();

router.post("/create", verifyToken, upload.single("file"), createPost);
router.get("/getPostUser/:userId", verifyToken, getPostUser);
router.get("/getPostUser", verifyToken, (req, res, next) => {
  req.params.userId = String(req.query.username || "");
  return getPostUser(req, res, next);
});
router.delete("/delete/:postId", verifyToken, deletePostById);

// --- Routes for Comments (phải đặt trước /:postId) ---
router.post("/comments/like/:commentId", verifyToken, toggleCommentLike);
router.post("/comments/:postId", verifyToken, addComment);
router.get("/comments/:itemType/:itemId", optionalVerifyToken, getCommentsForItem);

router.get("/:postId", verifyToken, getPostById);
router.post("/like/:postId", verifyToken, likePost);

export default router;
