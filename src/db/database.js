import mongoose from "mongoose"
const connectdb = async function connect(){
    try{
       await mongoose.connect(process.env.MONGODB_URI)
        console.log("...database connected succefully")
    }catch(err){
        console.log(err)
        console.log("error agaya meri jaan")
    }
}
export default connectdb;