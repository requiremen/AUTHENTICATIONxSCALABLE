import mongoose,{Schema} from "mongoose";
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken";
import crypto from "crypto"
const Userschema = new Schema ({
    avatar:{
        type :{
            url : String,
            localpath : String
        },
        default :{
            url:`https://placehold.co/200x200`,
            localpath : ""
        }
    },
    username :{
        type: String,
        required : true,
        unique : true,
        lowercase : true,
        trim : true,
        index :true
    },
    email:{
        type : String,
        required : true,
        unique: true,
        lowercase: true,
        trim : true

    },
    password:{
        type :String,
        required:[true,"password is required"]

    },
    isEmailverfied:{
        type:Boolean,
        required:false

    },
    refreshtoken:{
        type:String
    },
    forgotpasswordtoken:{
        type:String
    },
    forgotpasswordexpiry:{
        type : Date
    },
    Emailverificationtoken:{
        type:String
    },
    Emailverificationexpiry:{
        type :Date
    }
},
{
    timestamps:true,
},)
//prehook
Userschema.pre("save", async function () {
    if(!this.isModified("password")) return;
    this.password = await bcrypt.hash(this.password, 10);
})

//WRITING COMAPRING METHODS
Userschema.methods.comaparePassword = async function(password){
    return await bcrypt.compare(password, this.password);
};
Userschema.methods.generateaccesstoken = function(){
    return jwt.sign(
        {
            _id:this._id,
            email:this.email,
            username:this.username
        },
        process.env.ACCESS_TOKEN_SECRET,
        {expiresIn:process.env.ACCESS_TOKEN_EXPIRY}

    )
}
Userschema.methods.generaterefreshtoken = function(){
    return jwt.sign(
        {
            _id:this._id,
            email:this.email,
            username:this.username
        },
        process.env.REFRESH_TOKEN_SECRET,
        {expiresIn:process.env.REFRESH_TOKEN_EXPIRY}
    )
}
Userschema.methods.genereratetemptoken = function (){
    const unhashedtoken = crypto.randomBytes(20).toString("hex");
    const hashedtoken = crypto
    .createHash("sha256")
    .update(unhashedtoken)
    .digest("hex")
    const tokenexpiry = Date.now() + (20*60*1000);
    return {unhashedtoken,hashedtoken,tokenexpiry}

}
export const User = mongoose.model("User",Userschema)