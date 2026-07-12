import dotenv from "dotenv"
import express from "express"
import connectdb from "./db/database.js";
import cors from "cors"
import cookieParser from "cookie-parser";
dotenv.config({
    path:"./.env"
})
const app = express();
const port = process.env.PORT || 3001;
app.use(express.json());
app.use(express.urlencoded());
app.get("/",(req,res)=>{
    res.send("hello world")
})
app.get("/instagram",(req,res)=>{
    res.send("hey hi from instagram")
})
app.use(cors())
app.use(cookieParser())
//
import healthcheckrouter from "./routes/healthcheckup.route.js"
app.use("/api/v1/health",healthcheckrouter)
//
import registerroute from "./routes/register.route.js"
app.use("/api/v1/auth",registerroute);
connectdb().then(()=>{
    app.listen(port,()=>{
    console.log(`app is listning on ${port}`)
})
}).catch((err)=>{
    console.log(err)
})