import { asynchandeler } from "../utils/async.handeler.js"
let healthcheckup = asynchandeler((req,res)=>{
    res.status(200).json({
        msg:`server is running properly`
    })
})

export {healthcheckup}