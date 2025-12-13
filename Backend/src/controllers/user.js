const prisma = require("../config/database.js");
const bcrypt = require("bcryptjs");
const { createTokenForUser } = require("../services/authentication.js");

async function userSignup(req, res) {
  try {
    const { email, username, password } = req.body;

    // Validations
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
    console.error(error,"Error in userSignup");
    res.status(500).json({ error: "Server error" });
  }
}
async function userLogin(req, res) {
  try {
    const { email, password } = req.body;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(400).json({ error: "Invalid email or password email" });
    }
    if(user.role !=="customer"){
      return res.status(400).json({ error: "Invalid email or password cus" });
    }
    // Compare password with stored hash
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(400).json({ error: "Invalid email or password pas" });
    }
    // Password is correct!
    const token = createTokenForUser(user);
    res.cookie("token", token, {
      httpOnly: true,
      secure: false, // use false for Postman/localhost
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      message: "Login successful",
      token: token,
      user: {
        user_id: user.user_id,
        email: user.email,
        username: user.username,
        role: user.role,
      }
    });
  } catch (error) {
    console.error(error,"Error in userLogin");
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
    onsole.error(error,"Error in Admin Login");
    res.status(500).json({ error: "Server error" });
  }
}
async function userSignout(req,res) {
  try{
  res.clearCookie("token", {
    httpOnly: true,
    secure: true,      // same as login
    sameSite: "lax",   // same as login
    path: "/",         // same as login
});}catch(error){
  console.log(error,"Error in signout")
}
return res.status(200).json({ message: "Logged out successfully" });
}
async function userInfo(req, res) {
  try {
    const  email = req.user.email; 
    if (!email) return res.status(400).json({ error: "Email is required" });

    const user = await prisma.user.findUnique({
      where: { email },
      include: { 
        userProfile: true
      }
    });

    if (!user) return res.status(404).json({ error: "User not found" });

    // pick only needed fields
    const data = {
      first_name: user.userProfile?.first_name || "",
      last_name: user.userProfile?.last_name || "",
      email: user.email,
      phone: user.userProfile?.phone || ""
    };

    res.json({ user: data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
}
async function updateUserInfo(req, res) {
  try {
    const { email, first_name, last_name, phone } = req.body;

    if (!email) return res.status(400).json({ error: "Email is required" });

    // Find the user
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(404).json({ error: "User not found" });

    // 2️⃣ Upsert UserProfile
    const updatedProfile = await prisma.userProfile.upsert({
      where: { user_id: user.user_id },
      update: {
        first_name,
        last_name,
        phone
      },
      create: {
        user_id: user.user_id,
        first_name,
        last_name,
        phone,
        email,
        address: "",       // default empty
        appartment: "",
        city: "",
        postal_code: ""
      }
    });

    res.json({ user: updatedProfile });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
}



module.exports = { userSignup, userLogin,adminLogin , userSignout, userInfo , updateUserInfo };
