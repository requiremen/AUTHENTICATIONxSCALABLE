import { User } from "../models/user.model.js";
import { asynchandeler } from "../utils/async.handeler.js";
import { sendEmail } from "../utils/mail.js";
import { emailVerificationMailgenContent, forgotPasswordMailgenContent } from "../utils/mail.js";
import crypto from "crypto";
import jwt from "jsonwebtoken"

const genereteaccesstokenandrefreshtoken = async(userId)=>{
   try {
      const user = await User.findById(userId)
      const accesstoken = user.generateaccesstoken()
      const refreshtoken = user.generaterefreshtoken()
      user.refreshtoken = refreshtoken
      await user.save({validateBeforeSave:false})
      return {accesstoken,refreshtoken}
      
    
   } catch (error) {
    throw new Error(`${error} there is an error in throwing the accesstoken or refreshtoken`)
   }

}
const registeruser = (asynchandeler(async (req , res)=>{
    const username = req.body.username
    const password = req.body.password
    const email = req.body.email
    const existinguser = await User.findOne({
        $or : [{username},{email}]
    })
    if(existinguser){
        return res.status(400).json({
            msg:"user with email or username already exist"
        })
    }
    const user = await User.create({
        email,
        password,
        username,
        isEmailverfied : false
    })
    const {unhashedtoken,hashedtoken,tokenexpiry} = user.genereratetemptoken()
    user.Emailverificationtoken = hashedtoken
    user.Emailverificationexpiry = tokenexpiry
    await user.save({validateBeforeSave:false})


    await sendEmail({
    email: user.email,
    subject: "Please verify your email",
    mailgenContent: emailVerificationMailgenContent(
        user.username,
        `${req.protocol}://${req.get('host')}/api/v1/users/verify-email/${unhashedtoken}`
    )
    

});
   const created = await User.findById(user._id).select(
    "-password -refreshtoken -Emailverificationtoken -Emailverificationexpiry"
  )
  if(!created){
    return res.status(400).send({
        msg:"something went wrong"
    })

    
    
  }
  return res.status(200).json({
    msg:"registreation sucessfull email has been sent",
    created

  })

}))

const loginuser = (asynchandeler(async (req,res)=>{
    const username = req.body.username;
    const password = req.body.password;
    const email = req.body.email;
    if(!email){
       return res.status(400).json({
            msg:"pls provide the email"
        })
    
    }
    const user = await User.findOne({email});
    if(!user){
        return res.status(400).json({
            msg:`user is not registerd pls head towards the registeration`
        })
    }
    const passwordiscorrect = await user.comaparePassword(password);
    if(!passwordiscorrect){
        return res.status(400).json({
            msg:`wrong password de raha hai dalle ya dalli`
        })
    }
    const {accesstoken,refreshtoken} = await genereteaccesstokenandrefreshtoken(user._id);

    // now we will send some data in cookies as well aur hame woh bhejna nahin hai 
    // we will do this
    const loggedin = await User.findById(user._id).select(
     "-password -refreshtoken -Emailverificationtoken -Emailverificationexpiry"
    
    )
    const options  = {
        httpOnly:true,
        secure:true
    }

    return res.status(200).cookie("accesstoken",accesstoken,options).cookie("refreshtoken",refreshtoken,options).send({
        loggedin,
        accesstoken,
        refreshtoken,
        msg:"user is logged in succesfully"
    })
        
   
}))

const logoutuser = (asynchandeler(async (req,res)=>{
    // req.user is set by verifyjwt middleware
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $unset: { refreshtoken: 1 }
        },
        { new: true }
    )
    const options = {
        httpOnly:true,
        secure:true
    }
    return res.status(200)
        .clearCookie("accesstoken",options)
        .clearCookie("refreshtoken",options)
        .json({
            msg:"user logged out successfully"
        })
}))
const getcurrnentuser = (asynchandeler(async (req,res)=>{
    const currentuser = req.user;
    if(!currentuser){
        return res.status(400).json({
            msg:"user not available"
        })
    }
    return res.status(200).json({
        currentuser: currentuser,
        msg:"this the current user darling"
    })
    
}))
const Verifyemail = (asynchandeler(async (req,res)=>{
    const {emailverificationtoken} = req.params;
    if(!emailverificationtoken){
       return res.status(400).json({
            msg:"we dont have the emailverificationtoken in the url"
        })
    }
    const hashedtokengen = crypto
    .createHash("sha256")
    .update(emailverificationtoken)
    .digest("hex")
   const user = await User.findOne({
    Emailverificationtoken: hashedtokengen,
    Emailverificationexpiry: { $gt: Date.now() }
})

    if(!user){
        return res.status(400).json({
            msg:"token didnt match "

        })
    }
    user.isEmailverfied = true;
    user.Emailverificationexpiry = undefined;
    user.Emailverificationtoken = undefined;
    await user.save({validateBeforeSave:false})

    const senduserdata  = await User.findById(user._id).select(
         "-password -refreshtoken -Emailverificationtoken -Emailverificationexpiry"

    )

    return res.status(200).json({
        senduserdata,
        msg:"verification of email is completed"
    })
    
}))

const resendemail = (asynchandeler(async (req,res)=>{
    // req.user comes from verifyjwt middleware
    const user = await User.findById(req.user._id)
    if(!user){
        return res.status(400).json({
            msg:"user not found"
        })
    }
    if(user.isEmailverfied){
        return res.status(400).json({
            msg:"email is already verified"
        })
    }
    // generate new token
    const {unhashedtoken,hashedtoken,tokenexpiry} = user.genereratetemptoken()
    user.Emailverificationtoken = hashedtoken
    user.Emailverificationexpiry = tokenexpiry
    await user.save({validateBeforeSave:false})

    await sendEmail({
        email: user.email,
        subject: "Resend: Please verify your email",
        mailgenContent: emailVerificationMailgenContent(
            user.username,
            `${req.protocol}://${req.get('host')}/api/v1/users/verify-email/${unhashedtoken}`
        )
    })

    return res.status(200).json({
        msg:"verification email has been resent successfully"
    })
}))
const refreshaccesstoken = (asynchandeler(async(req,res)=>{
    const refreshtokenn = req.cookies?.refreshtoken || req.body.refreshtoken;
    if(!refreshtokenn){
        return res.status(400).json({
            msg:"pls send the refreshtoken in the body or cookies"
        })
    }
    const decoded = jwt.verify(refreshtokenn, process.env.REFRESH_TOKEN_SECRET)
    const user = await User.findById(decoded?._id);
    if(!user){
        return res.status(400).json({
            msg:"user not found"
        })
    }
    if(user.refreshtoken !== refreshtokenn){
       return res.status(400).json({
        msg:"the refresh token do not match"
       })
    }
    const {accesstoken, refreshtoken:newrefreshtoken} = await genereteaccesstokenandrefreshtoken(user._id);

    const options = {
        httpOnly:true,
        secure:true
    }
    return res.status(200)
        .cookie("accesstoken",accesstoken,options)
        .cookie("refreshtoken",newrefreshtoken,options)
        .json({
            accesstoken,
            refreshtoken: newrefreshtoken,
            msg:"new access and refreshtoken is generated"
        })
}))

// FORGOT PASSWORD - sends reset email (no login required)
const forgotpassword = (asynchandeler(async (req,res)=>{
    const {email} = req.body;
    if(!email){
        return res.status(400).json({
            msg:"pls provide the email"
        })
    }
    const user = await User.findOne({email});
    if(!user){
        return res.status(400).json({
            msg:"user with this email does not exist"
        })
    }
    // generate temp token using your existing method
    const {unhashedtoken,hashedtoken,tokenexpiry} = user.genereratetemptoken()
    user.forgotpasswordtoken = hashedtoken
    user.forgotpasswordexpiry = tokenexpiry
    await user.save({validateBeforeSave:false})

    await sendEmail({
        email: user.email,
        subject: "Password Reset Request",
        mailgenContent: forgotPasswordMailgenContent(
            user.username,
            `${req.protocol}://${req.get('host')}/api/v1/auth/reset-password/${unhashedtoken}`
        )
    })

    return res.status(200).json({
        msg:"password reset email has been sent to your email"
    })
}))

// RESET PASSWORD - validates token from URL and sets new password (no login required)
const resetpassword = (asynchandeler(async (req,res)=>{
    const {resettoken} = req.params;
    const {newpassword} = req.body;
    if(!resettoken){
        return res.status(400).json({
            msg:"reset token is missing from url"
        })
    }
    if(!newpassword){
        return res.status(400).json({
            msg:"pls provide the new password"
        })
    }
    // hash the token from URL to match with the one stored in DB
    const hashedtoken = crypto
        .createHash("sha256")
        .update(resettoken)
        .digest("hex")

    const user = await User.findOne({
        forgotpasswordtoken: hashedtoken,
        forgotpasswordexpiry: { $gt: Date.now() }
    })
    if(!user){
        return res.status(400).json({
            msg:"token is invalid or has expired"
        })
    }
    // set new password (pre-save hook will hash it)
    user.password = newpassword
    user.forgotpasswordtoken = undefined
    user.forgotpasswordexpiry = undefined
    await user.save({validateBeforeSave:false})

    return res.status(200).json({
        msg:"password has been reset successfully, you can login now"
    })
}))

// CHANGE PASSWORD - for logged in users (requires verifyjwt)
const changepassword = (asynchandeler(async (req,res)=>{
    const {oldpassword,newpassword} = req.body;
    if(!oldpassword || !newpassword){
        return res.status(400).json({
            msg:"pls provide both old and new password"
        })
    }
    // req.user._id comes from verifyjwt middleware
    const user = await User.findById(req.user._id)
    if(!user){
        return res.status(400).json({
            msg:"user not found"
        })
    }
    // verify old password first
    const isoldpasswordcorrect = await user.comaparePassword(oldpassword)
    if(!isoldpasswordcorrect){
        return res.status(400).json({
            msg:"old password is incorrect"
        })
    }
    // set new password (pre-save hook will hash it)
    user.password = newpassword
    await user.save({validateBeforeSave:false})

    return res.status(200).json({
        msg:"password changed successfully"
    })
}))

export {registeruser,genereteaccesstokenandrefreshtoken,loginuser,logoutuser,getcurrnentuser,Verifyemail,resendemail,refreshaccesstoken,forgotpassword,resetpassword,changepassword}
