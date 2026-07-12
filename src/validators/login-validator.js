import { body } from "express-validator";

export const loginvalidator = ()=>{
    return [
        body("email")
        .trim()
        .notEmpty()
        .withMessage("pls provide the email")
        .isEmail()
        .withMessage("write the correct format of email"),

        body("password")
        .trim()
        .notEmpty()
        .withMessage("pls provide the password")
    ]
}
