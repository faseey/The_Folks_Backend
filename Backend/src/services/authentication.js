const jwt = require("jsonwebtoken")


const secret = "fasih12345"


function createTokenForUser(user){
    const payload = {
        user_id:user.user_id,
        username: user.username,
        email: user.email,
        role: user.role

    }
    const token = jwt.sign(payload, secret);
    return token;
}

function validateToken(token){
    const payload = jwt.verify(token,secret);
    return payload;
}

module.exports ={
    createTokenForUser,validateToken
}