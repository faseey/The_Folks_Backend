const prisma = require("../../config/database.js");
const bcrypt = require("bcryptjs");
const nodemailer = require("nodemailer");
const { createTokenForUser } = require("../../services/authentication.js");
//checking if user is sign in already donot signin then res. logout first
// Helper function to generate 6-digit OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// async function userSignup(req, res) {
//   try {
//     const { email, username, password } = req.body;

//     // Validations
//     if (!email || !password) {
//       return res.status(400).json({ error: "Email and password are required" });
//     }

//     if (password.length < 6) {
//       return res
//         .status(400)
//         .json({ error: "Password must be at least 6 characters" });
//     }

//     // Check if user already exists
//     const existingUser = await prisma.user.findFirst({
//       where: {
//         OR: [{ email: email }, { username: username }],
//       },
//     });

//     if (existingUser) {
//       return res
//         .status(400)
//         .json({ error: "Email or username already exists" });
//     }

//     // Hash password
//     const salt = await bcrypt.genSalt(10);
//     const password_hash = await bcrypt.hash(password, salt);

//     // Create user (isVerified = false by default)
//     const newUser = await prisma.user.create({
//       data: {
//         email,
//         username: username || null,
//         password_hash,
//         role: "customer",
//         is_active: true,
//         isVerified: false,
//       },
//     });

//     // Generate OTP
//     const otp = generateOTP();
//     const expiresAt = new Date();
//     expiresAt.setMinutes(expiresAt.getMinutes() + 10); // 10 min expiry

//     // Store OTP in database
//     await prisma.emailVerification.create({
//       data: {
//         email: email,
//         otp: otp,
//         expiresAt: expiresAt,
//       },
//     });

//     // Create SMTP transporter
//     const transporter = nodemailer.createTransport({
//       service: 'gmail',
//       port: process.env.EMAIL_PORT,
//       secure: false,
//       auth: {
//         user: process.env.EMAIL_USER,
//         pass: process.env.EMAIL_PASS,
//       },
//     });

//     // Send OTP email
//     await transporter.sendMail({
//       from: `"The Folks" <${process.env.EMAIL_USER}>`,
//       to: email,
//       subject: "Verify Your Email - OTP Code",
//       html: `
//         <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
//           <h2 style="color: #333;">Welcome to The Folks!</h2>
//           <p>Thank you for signing up. Please verify your email address using the OTP below:</p>
//           <div style="background-color: #f4f4f4; padding: 20px; text-align: center; margin: 20px 0;">
//             <h1 style="color: #4CAF50; letter-spacing: 5px; margin: 0;">${otp}</h1>
//           </div>
//           <p>This code will expire in <strong>10 minutes</strong>.</p>
//           <p>If you didn't create an account, please ignore this email.</p>
//           <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
//           <p style="color: #999; font-size: 12px;">This is an automated message, please do not reply.</p>
//         </div>
//       `,
//     });

//     // Don't send password back
//     const { password_hash: _, ...userWithoutPassword } = newUser;

//     res.status(201).json({
//       message: "User created successfully. Please check your email for OTP verification.",
//       user: userWithoutPassword,
//       requiresVerification: true,
//     });
//   } catch (error) {
//     console.error(error, "Error in userSignup");
//     res.status(500).json({ error: "Server error" });
//   }
// }
const transporterConfigs = [
  {
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  },
  {
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  },
  {
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    tls: {
      rejectUnauthorized: false,
    },
  },
];

async function sendEmailWithFallback(mailOptions) {
  let lastError = null;

  for (let i = 0; i < transporterConfigs.length; i++) {
    try {
      const config = transporterConfigs[i];
      const transporter = nodemailer.createTransport(config);
      
      // Log which config is being tried
      const configDescription = config.service 
        ? `Gmail service (automatic)` 
        : `${config.host}:${config.port} (${config.secure ? 'SSL' : 'TLS'})`;
      
      console.log(`Attempting email with config ${i + 1}: ${configDescription}`);
      
      const info = await transporter.sendMail(mailOptions);
      
      // Success log with details
      console.log(`✓ Email sent successfully!`);
      console.log(`  Method: Config ${i + 1} - ${configDescription}`);
      console.log(`  Message ID: ${info.messageId}`);
      
      return { success: true, configUsed: i + 1, method: configDescription };
    } catch (error) {
      const configDescription = config.service 
        ? `Gmail service` 
        : `${config.host}:${config.port}`;
      console.log(`❌ Config ${i + 1} (${configDescription}) failed: ${error.message}`);
      lastError = error;
      
      if (i < transporterConfigs.length - 1) {
        console.log(`⏭️  Trying next configuration...`);
        continue;
      }
    }
  }

  console.error(`❌ All email configurations failed. Last error:`, lastError.message);
  throw lastError;
}

function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// REPLACE YOUR ENTIRE userSignup FUNCTION WITH THIS:
async function userSignup(req, res) {
  try {
    const { email, username, password } = req.body;

    // Validations
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    if (!validateEmail(email)) {
      return res.status(400).json({ error: "Invalid email format" });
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

    // Create user (isVerified = false by default)
    const newUser = await prisma.user.create({
      data: {
        email,
        username: username || null,
        password_hash,
        role: "customer",
        is_active: true,
        isVerified: false,
      },
    });

    console.log(`✓ User created: ${email}`);

    // Generate OTP
    const otp = generateOTP();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10); // 10 min expiry

    // Delete any old OTPs for this email
    await prisma.emailVerification.deleteMany({
      where: { email: email },
    });

    // Store OTP in database
    await prisma.emailVerification.create({
      data: {
        email: email,
        otp: otp,
        expiresAt: expiresAt,
      },
    });

    console.log(`✓ OTP generated for ${email}: ${otp}`);

    // Prepare email
    const mailOptions = {
      from: `"The Folks" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Verify Your Email - OTP Code",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Welcome to The Folks!</h2>
          <p>Thank you for signing up. Please verify your email address using the OTP below:</p>
          <div style="background-color: #f4f4f4; padding: 20px; text-align: center; margin: 20px 0;">
            <h1 style="color: #4CAF50; letter-spacing: 5px; margin: 0;">${otp}</h1>
          </div>
          <p>This code will expire in <strong>10 minutes</strong>.</p>
          <p>If you didn't create an account, please ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">This is an automated message, please do not reply.</p>
        </div>
      `,
    };

    // Send email with fallback (non-blocking)
 sendEmailWithFallback(mailOptions)
  .then((result) => {
    console.log(`✓ OTP email delivered to ${email}`);
    console.log(`  Used: ${result.method}`);
  })
  .catch((error) => {
    console.error(`❌ Failed to send OTP email to ${email}:`, error.message);
  });
    // Don't send password back
    const { password_hash: _, ...userWithoutPassword } = newUser;

    res.status(201).json({
      message: "User created successfully. Please check your email for OTP verification.",
      user: userWithoutPassword,
      requiresVerification: true,
    });
  } catch (error) {
    console.error(error, "Error in userSignup");
    
    // Handle specific Prisma errors
    if (error.code === 'P2002') {
      return res.status(400).json({ 
        error: "Email or username already exists" 
      });
    }
    
    res.status(500).json({ error: "Server error" });
  }
}
async function userLogin(req, res) {
  console.log("req", req.body);
  try {
    const { emailOrUsername, password } = req.body;

    // Find user with emailVerification relation
    const user = await prisma.user.findFirst({
      where: { 
                OR: [
          { email: emailOrUsername },
          { username: emailOrUsername }
        ]
       },
      include: { emailVerification: true }, // Include OTP info
    });

    if (!user) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    if (user.role !== "customer") {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    // Compare password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    // Check if email is verified
    if (!user.isVerified) {
      return res.status(403).json({
        error: "Email not verified. Please check your email for OTP.",
        requiresVerification: true,
        email: user.email,
      });
    }

    // Password correct & verified - create token
    const token = createTokenForUser(user);
    res.cookie("token", token, {
      httpOnly: true,
      secure: false,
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
      },
    });
  } catch (error) {
    console.error(error, "Error in userLogin");
    res.status(500).json({ error: "Server error" });
  }
}
async function userSignout(req, res) {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: true, // same as login
      sameSite: "lax", // same as login
      path: "/", // same as login
    });
  } catch (error) {
    console.log(error, "Error in signout");
  }
  return res.status(200).json({ message: "Logged out successfully" });
}

async function userInfo(req, res) {
  console.log("in user info", req.user);
  const userId = req.user?.user_id;
  try {
    if (!userId) {
      return res.status(400).json({ error: "login first" });
    }
    const user = await prisma.user.findUnique({
      where: { user_id: userId },
      include: {
        userProfile: true,
      },
    });
    console.log(user.userProfile);
    if (!user) {
      return res.status(404).json({ message: "user not found" });
    }
    if (!user.userProfile) {
      res.json({
        userProfile: null,
        needProfile: true,
      });
    }
    return res.json({
      userProfile: user.userProfile,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ error: "Server error" });
  }
}
async function updateUserInfo(req, res) {
  try {
    const userId = req.user?.user_id;
    if (!userId) {
      return res.status(400).json({ error: "user not authenticated" });
    }
    const {
      first_name,
      last_name,
      phone,
      address,
      appartment,
      city,
      postal_code,
    } = req.body;
    if (
      !first_name ||
      !last_name ||
      !phone ||
      !address ||
      !appartment ||
      !city ||
      !postal_code
    ) {
      return res.json({ message: "all fields are reuiqred" });
    }
    // Find the user
    const user = await prisma.user.findUnique({
      where: { user_id: userId },
      include: { userProfile: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    const updatedUserProfile = await prisma.userProfile.upsert({
      where: { profile_id: userId },
      update: {
        profile_id: userId,
        first_name,
        last_name,
        email: user.email,
        phone,
        address,
        appartment,
        city,
        postal_code,
      },
      create: {
        profile_id: userId,
        first_name,
        last_name,
        email: user.email,
        phone,
        address,
        appartment,
        city,
        postal_code,
      },
    });
    return res.json({
      message: "user profile completed successfully",
      userProfile: updatedUserProfile,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
}
async function resendOTP(req, res) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: { emailVerification: true },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // If already verified
    if (user.isVerified) {
      return res.status(400).json({ error: "Email already verified. Please login." });
    }

    // Check if there's an active (non-expired) OTP
    if (user.emailVerification) {
      const now = new Date();
      const expiresAt = new Date(user.emailVerification.expiresAt);

      if (now < expiresAt) {
        // OTP is still alive
        const timeLeft = Math.ceil((expiresAt - now) / 1000 / 60); // minutes
        return res.status(429).json({
          error: `An OTP was recently sent. Please try again after ${timeLeft} minute(s).`,
          retryAfter: timeLeft,
          expiresAt: expiresAt,
        });
      }
    }

    // Generate new OTP
    const otp = generateOTP();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

    // Update/Create OTP
    await prisma.emailVerification.upsert({
      where: { email },
      update: {
        otp: otp,
        expiresAt: expiresAt,
        createdAt: new Date(),
      },
      create: {
        email: email,
        otp: otp,
        expiresAt: expiresAt,
      },
    });

    // Send email
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"The Folks" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Verify Your Email - New OTP Code",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Email Verification</h2>
          <p>You requested a new OTP. Please use the code below to verify your email:</p>
          <div style="background-color: #f4f4f4; padding: 20px; text-align: center; margin: 20px 0;">
            <h1 style="color: #4CAF50; letter-spacing: 5px; margin: 0;">${otp}</h1>
          </div>
          <p>This code will expire in <strong>10 minutes</strong>.</p>
          <p>If you didn't request this, please ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">This is an automated message, please do not reply.</p>
        </div>
      `,
    });

    res.status(200).json({
      message: "New OTP sent to your email successfully",
      expiresIn: 10, // minutes
    });
  } catch (error) {
    console.error(error, "Error in resendOTP");
    res.status(500).json({ error: "Server error" });
  }
}
async function verifyOTP(req, res) {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ error: "Email and OTP are required" });
    }

    // Find user with OTP
    const user = await prisma.user.findUnique({
      where: { email },
      include: { emailVerification: true },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Already verified
    if (user.isVerified) {
      return res.status(400).json({ error: "Email already verified. Please login." });
    }

    // Check if OTP exists
    if (!user.emailVerification) {
      return res.status(400).json({ error: "No OTP found. Please request a new one." });
    }

    // Check if OTP expired
    const now = new Date();
    if (now > user.emailVerification.expiresAt) {
      // Delete expired OTP
      await prisma.emailVerification.delete({
        where: { email },
      });
      return res.status(400).json({ error: "OTP has expired. Please request a new one." });
    }

    // Check if OTP matches
    if (user.emailVerification.otp !== otp) {
      return res.status(400).json({ error: "Invalid OTP. Please try again." });
    }

    // OTP is valid - Update user and delete OTP in transaction
    await prisma.$transaction([
      prisma.user.update({
        where: { email },
        data: { isVerified: true },
      }),
      prisma.emailVerification.delete({
        where: { email },
      }),
    ]);

    // Get updated user
    const verifiedUser = await prisma.user.findUnique({
      where: { email },
    });

    // Auto-login: Create token
    const token = createTokenForUser(verifiedUser);
    res.cookie("token", token, {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      message: "Email verified successfully! You are now logged in.",
      verified: true,
      token: token,
      user: {
        user_id: verifiedUser.user_id,
        email: verifiedUser.email,
        username: verifiedUser.username,
        role: verifiedUser.role,
      },
    });
  } catch (error) {
    console.error(error, "Error in verifyOTP");
    res.status(500).json({ error: "Server error" });
  }
}
async function forgotPassword(req, res) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email },
      include: { passwordReset: true },
    });

    if (!user) {
      // Don't reveal if user exists or not (security)
      return res.status(200).json({
        message: "If this email exists, you will receive a password reset OTP.",
      });
    }

    // Delete any expired password reset OTPs for this user
    if (user.passwordReset) {
      const now = new Date();
      if (now > user.passwordReset.expiresAt) {
        await prisma.passwordReset.delete({
          where: { email },
        });
      } else {
        // There's an active OTP
        const timeLeft = Math.ceil((user.passwordReset.expiresAt - now) / 1000 / 60);
        return res.status(429).json({
          error: `A password reset OTP was recently sent. Please try again after ${timeLeft} minute(s).`,
          retryAfter: timeLeft,
        });
      }
    }

    // Generate new OTP
    const otp = generateOTP();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10); // 10 min expiry

    // Store OTP
    await prisma.passwordReset.upsert({
      where: { email },
      update: {
        otp: otp,
        expiresAt: expiresAt,
        createdAt: new Date(),
      },
      create: {
        email: email,
        otp: otp,
        expiresAt: expiresAt,
      },
    });

    // Send OTP email
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"The Folks" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Password Reset - OTP Code",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p>You requested to reset your password. Please use the OTP below:</p>
          <div style="background-color: #f4f4f4; padding: 20px; text-align: center; margin: 20px 0;">
            <h1 style="color: #FF5722; letter-spacing: 5px; margin: 0;">${otp}</h1>
          </div>
          <p>This code will expire in <strong>10 minutes</strong>.</p>
          <p><strong>If you didn't request this, please ignore this email.</strong></p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">This is an automated message, please do not reply.</p>
        </div>
      `,
    });

    res.status(200).json({
      message: "If this email exists, you will receive a password reset OTP.",
      expiresIn: 10, // minutes
    });
  } catch (error) {
    console.error(error, "Error in forgotPassword");
    res.status(500).json({ error: "Server error" });
  }
}
async function resetPassword(req, res) {
  try {
    console.log(req.body)
    const { email, otp, newPassword } = req.body;

    // Validation
    if (!email || !otp || !newPassword) {
      return res.status(400).json({ 
        error: "Email, OTP, and new password are required" 
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ 
        error: "Password must be at least 6 characters" 
      });
    }

    // Find user with password reset OTP
    const user = await prisma.user.findUnique({
      where: { email },
      include: { passwordReset: true },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Check if password reset OTP exists
    if (!user.passwordReset) {
      return res.status(400).json({ 
        error: "No password reset request found. Please request a new OTP." 
      });
    }

    // Check if OTP expired
    const now = new Date();
    if (now > user.passwordReset.expiresAt) {
      // Delete expired OTP
      await prisma.passwordReset.delete({
        where: { email },
      });
      return res.status(400).json({ 
        error: "OTP has expired. Please request a new one." 
      });
    }

    // Check if OTP matches
    if (user.passwordReset.otp !== otp) {
      return res.status(400).json({ error: "Invalid OTP. Please try again." });
    }

    // OTP is valid - Hash new password
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(newPassword, salt);



    // Update password and delete OTP in transaction
    await prisma.$transaction([
      prisma.user.update({
        where: { email },
        data: { 
          password_hash: password_hash,
          updated_at: new Date(),
        },
      }),
      prisma.passwordReset.delete({
        where: { email },
      }),
    ]);

    // Send confirmation email
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"The Folks" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Password Changed Successfully",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Changed</h2>
          <p>Your password has been successfully changed.</p>
          <p>If you didn't make this change, please contact support immediately.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">This is an automated message, please do not reply.</p>
        </div>
      `,
    });

    return res.status(200).json({
      message: "Password reset successfully. You can now login with your new password.",
      success: true,
    });
  } catch (error) {
    console.error(error, "Error in resetPassword");
    res.status(500).json({ error: "Server error" });
  }
}
async function resendPasswordResetOTP(req, res) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: { passwordReset: true },
    });

    if (!user) {
      return res.status(200).json({
        message: "If this email exists, you will receive a password reset OTP.",
      });
    }

    // Check if there's an active (non-expired) OTP
    if (user.passwordReset) {
      const now = new Date();
      const expiresAt = new Date(user.passwordReset.expiresAt);

      if (now < expiresAt) {
        // OTP is still alive
        const timeLeft = Math.ceil((expiresAt - now) / 1000 / 60);
        return res.status(429).json({
          error: `An OTP was recently sent. Please try again after ${timeLeft} minute(s).`,
          retryAfter: timeLeft,
        });
      }
    }

    // Generate new OTP
    const otp = generateOTP();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

    // Update/Create OTP
    await prisma.passwordReset.upsert({
      where: { email },
      update: {
        otp: otp,
        expiresAt: expiresAt,
        createdAt: new Date(),
      },
      create: {
        email: email,
        otp: otp,
        expiresAt: expiresAt,
      },
    });

    // Send email
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"The Folks" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Password Reset - New OTP Code",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p>You requested a new OTP. Please use the code below:</p>
          <div style="background-color: #f4f4f4; padding: 20px; text-align: center; margin: 20px 0;">
            <h1 style="color: #FF5722; letter-spacing: 5px; margin: 0;">${otp}</h1>
          </div>
          <p>This code will expire in <strong>10 minutes</strong>.</p>
          <p>If you didn't request this, please ignore this email.</p>
        </div>
      `,
    });

    res.status(200).json({
      message: "New OTP sent to your email successfully",
      expiresIn: 10,
    });
  } catch (error) {
    console.error(error, "Error in resendPasswordResetOTP");
    res.status(500).json({ error: "Server error" });
  }
}
module.exports = {
  userSignup,
  userLogin,
  userSignout,
  userInfo,
  updateUserInfo,
  verifyOTP,
  resendOTP,
  forgotPassword,
  resetPassword,
  resendPasswordResetOTP
};
