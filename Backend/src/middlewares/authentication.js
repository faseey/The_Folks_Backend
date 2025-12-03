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
function adminOnly(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ error: "Forbidden" });
    }
    next();
}

module.exports = {checkForAuthenticationCookie,adminOnly}