const prisma = require("../config/database.js");
const bcrypt = require("bcryptjs");
const { createTokenForUser } = require("../services/authentication.js");

async function userSignup(req, res) {
  console.log("START - in signup function");
  try {
    const { email, username, password } = req.body;
    console.log("📨 req.body:", req.body);

    // Validation
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });
    }

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: email }, { username: username }],
      },
    });

    if (existingUser) {
      return res
        .status(400)
        .json({ error: "Email or username already exists" });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Create user
    const newUser = await prisma.user.create({
      data: {
        email,
        username: username || null,
        password_hash,
        role: "customer",
        is_active: true,
      },
    });

    // Don't send password back
    const { password_hash: _, ...userWithoutPassword } = newUser;

    res.status(201).json({
      message: "User created successfully",
      user: userWithoutPassword,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
}
async function userLogin(req, res) {
  console.log("in login");
  try {
    const { email, password } = req.body;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });
    console.log(user);
    if (!user) {
      return res.status(400).json({ error: "Invalid email or password" });
    }
    if(user.role ==="customer"){
      return res.status(400).json({ error: "Invalid email or password" });
    }
    // Compare password with stored hash
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(400).json({ error: "Invalid email or password" });
    }
    if(user.role !=="customer"){
      return res.status(400).json({ error: "Invalid email or password" });
    }
    // Password is correct!
    const token = createTokenForUser(user);
    res.cookie("token", token, {
      httpOnly: true,
      secure: true, // use false for Postman/localhost
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      message: "Login successful",
    });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
}
async function adminLogin(req, res) {
  console.log("in  admin login");
  try {
    const { email, password } = req.body;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(400).json({ error: "Invalid email or password" });
    }
        if(user.role !=="admin"){
      return res.status(400).json({ error: "Invalid email or password of admin" });
    }
    // Compare password with stored hash
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    // Password is correct!
    const token = createTokenForUser(user);
    res.cookie("token", token, {
      httpOnly: true,
      secure: true, // use false for Postman/localhost
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      message: "Login successful",
    });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
}
async function userSignout(req,res) {
  res.clearCookie("token", {
    httpOnly: true,
    secure: true,      // same as login
    sameSite: "lax",   // same as login
    path: "/",         // same as login
});
return res.status(200).json({ message: "Logged out successfully" });
}
module.exports = { userSignup, userLogin,adminLogin , userSignout };
