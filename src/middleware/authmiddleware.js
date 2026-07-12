import { User } from "../models/user.model.js";
import jwt from "jsonwebtoken";
export const verifyjwt = async (req,res,next) =>{
    const token = req.cookies?.accesstoken || req.headers["authorization"]?.replace("Bearer ","");
    if(!token){
        return res.status(401).json({
            msg:"pls provide me the token"
        })
    }
    try {
        const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
        const user = await User.findById(decoded?._id).select(
            "-password -refreshtoken -Emailverificationtoken -Emailverificationexpiry"
        )
        if(!user){
            return res.status(401).json({
                msg:"invalid token, user not found"
            })
        }
        req.user = user
        next()
            
    } catch (error) {
        return res.status(401).json({
            msg:"invalid or expired token"
        })
    }

}
