import { body } from "express-validator";

export const registervalidator = ()=>{
    return [
        body("email")
        .trim()
        .notEmpty()
        .withMessage("pls fill the email")
        .isEmail()
        .withMessage("write the correct format of email"),

        body("username")
        .trim()
        .notEmpty()
        .withMessage("fill the username")
        .isLength({min :3}).withMessage("name must be atleast 3 characters")
    ]
}