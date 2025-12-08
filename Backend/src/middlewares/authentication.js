const { validateToken } = require("../services/authentication");

function checkForAuthenticationCookie(tokenName) {
  return async (req, res, next) => {
    try {
      let token = null;

      // ✅ Check for token in Authorization header (for mobile)
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7); // Remove "Bearer " prefix
      }

      // ✅ Check for token in cookies (for web/browser)
      if (!token) {
        token = req.cookies[tokenName];
      }

      // No token found
      if (!token) {
        console.log("❌ No authentication token found");
        return next(); // Continue without auth
      }
      console.log("i am here")
      // Validate token
      const userPayload = await validateToken(token);
      req.user = userPayload;
      console.log("✅ User authenticated:", req.user);

    } catch (err) {
      console.error("Token validation error:", err);
    }

    next();
  };
}
function adminOnly(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ error: "Forbidden" });
    }
    next();
}

module.exports = {checkForAuthenticationCookie,adminOnly}