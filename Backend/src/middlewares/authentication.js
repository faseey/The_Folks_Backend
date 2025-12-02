const { validateToken } = require("../services/authentication");

function checkForAuthenticationCookie(cookieName){
    return async(req,res,next) =>{
        const tokenCookieValue = req.cookies[cookieName]
        if(!tokenCookieValue){
            console.log("not authenitcc/////////////////////////////////////////");

           return next();
        }
        try{
        const userPayLoad = await validateToken(tokenCookieValue)
         console.log("authenitcc/////////////////////////////////////////");




        req.user = userPayLoad
        console.log(req.user);
        }catch(err){

        }
        next();
    }
}
module.exports = {checkForAuthenticationCookie}