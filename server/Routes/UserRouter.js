import express from "express";
import { auth } from "../Middleware/auth.js";
import { getPublishedCreations, getUserCreations, toggleLikeCreation } from "../Controllers/usercontrolller.js";

const userRouter=express.Router();
userRouter.get('/get-user-creations',auth,getUserCreations)
userRouter.get('/get-published-creations',auth,getPublishedCreations)
userRouter.post('/toggle-like-creations',auth,toggleLikeCreation)

export default userRouter;


