const prisma = require("../../config/database.js");
const bcrypt = require("bcryptjs");
const nodemailer = require("nodemailer");
const brevo = require('@getbrevo/brevo');
const { createTokenForUser } = require("../../services/authentication.js");

// ====================================
// HELPER FUNCTIONS
// ====================================

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

async function sendEmail(mailOptions) {
  try {
    // Use Brevo on production (when API key is set)
    if (process.env.BREVO_API_KEY) {
      const apiInstance = new brevo.TransactionalEmailsApi();
      apiInstance.setApiKey(
        brevo.TransactionalEmailsApiApiKeys.apiKey,
        process.env.BREVO_API_KEY
      );

      const sendSmtpEmail = new brevo.SendSmtpEmail();
      sendSmtpEmail.sender = { 
        name: "The Folks", 
        email: process.env.EMAIL_USER 
      };
      sendSmtpEmail.to = [{ email: mailOptions.to }];
      sendSmtpEmail.subject = mailOptions.subject;
      sendSmtpEmail.htmlContent = mailOptions.html;

      console.log(`Sending email via Brevo to ${mailOptions.to}...`);
      const result = await apiInstance.sendTransacEmail(sendSmtpEmail);
      console.log(`Email sent successfully via Brevo`);
      console.log(`Message ID: ${result.messageId}`);
      
      return { success: true, method: 'Brevo', messageId: result.messageId };
    }

    // Use Gmail on localhost (fallback)
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    console.log(`Sending email via Gmail to ${mailOptions.to}...`);
    const info = await transporter.sendMail(mailOptions);
    console.log(`Email sent successfully via Gmail`);
    console.log(`Message ID: ${info.messageId}`);
    
    return { success: true, messageId: info.messageId, method: 'Gmail' };
  } catch (error) {
    console.error(`Failed to send email:`, error.message);
    console.error('Error details:', error);
    throw error;
  }
}

// ====================================
// USER SIGNUP
// ====================================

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

    // Create user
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

    console.log(`User created: ${email}`);

    // Generate OTP
    const otp = generateOTP();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

    // Delete old OTPs
    await prisma.emailVerification.deleteMany({
      where: { email: email },
    });

    // Store OTP
    await prisma.emailVerification.create({
      data: {
        email: email,
        otp: otp,
        expiresAt: expiresAt,
      },
    });

    console.log(`OTP generated for ${email}: ${otp}`);

    // Send email (non-blocking)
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

    sendEmail(mailOptions)
      .then((result) => console.log(`OTP email delivered to ${email} via ${result.method}`))
      .catch((error) => console.error(`Email failed:`, error.message));

    // Return success immediately
    const { password_hash: _, ...userWithoutPassword } = newUser;

    res.status(201).json({
      message: "User created successfully. Please check your email for OTP verification.",
      user: userWithoutPassword,
      requiresVerification: true,
    });
  } catch (error) {
    console.error(error, "Error in userSignup");

    if (error.code === "P2002") {
      return res.status(400).json({
        error: "Email or username already exists",
      });
    }

    res.status(500).json({ error: "Server error" });
  }
}

// ====================================
// USER LOGIN
// ====================================

async function userLogin(req, res) {
  console.log("req", req.body);
  try {
    const { emailOrUsername, password } = req.body;

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: emailOrUsername }, { username: emailOrUsername }],
      },
      include: { emailVerification: true },
    });

    if (!user) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    if (user.role !== "customer") {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        error: "Email not verified. Please check your email for OTP.",
        requiresVerification: true,
        email: user.email,
      });
    }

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

// ====================================
// USER SIGNOUT
// ====================================

async function userSignout(req, res) {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  } catch (error) {
    console.log(error, "Error in signout");
  }
  return res.status(200).json({ message: "Logged out successfully" });
}

// ====================================
// USER INFO
// ====================================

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

// ====================================
// UPDATE USER INFO
// ====================================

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
      return res.json({ message: "all fields are required" });
    }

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

// ====================================
// VERIFY OTP
// ====================================

async function verifyOTP(req, res) {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ error: "Email and OTP are required" });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { emailVerification: true },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (user.isVerified) {
      return res
        .status(400)
        .json({ error: "Email already verified. Please login." });
    }

    if (!user.emailVerification) {
      return res
        .status(400)
        .json({ error: "No OTP found. Please request a new one." });
    }

    const now = new Date();
    if (now > user.emailVerification.expiresAt) {
      await prisma.emailVerification.delete({
        where: { email },
      });
      return res
        .status(400)
        .json({ error: "OTP has expired. Please request a new one." });
    }

    if (user.emailVerification.otp !== otp) {
      return res.status(400).json({ error: "Invalid OTP. Please try again." });
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { email },
        data: { isVerified: true },
      }),
      prisma.emailVerification.delete({
        where: { email },
      }),
    ]);

    const verifiedUser = await prisma.user.findUnique({
      where: { email },
    });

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

// ====================================
// RESEND OTP
// ====================================

async function resendOTP(req, res) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { emailVerification: true },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (user.isVerified) {
      return res
        .status(400)
        .json({ error: "Email already verified. Please login." });
    }

    if (user.emailVerification) {
      const now = new Date();
      const expiresAt = new Date(user.emailVerification.expiresAt);

      if (now < expiresAt) {
        const timeLeft = Math.ceil((expiresAt - now) / 1000 / 60);
        return res.status(429).json({
          error: `An OTP was recently sent. Please try again after ${timeLeft} minute(s).`,
          retryAfter: timeLeft,
          expiresAt: expiresAt,
        });
      }
    }

    const otp = generateOTP();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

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

    console.log(`New OTP generated for ${email}: ${otp}`);

    const mailOptions = {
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
    };

    sendEmail(mailOptions)
      .then((result) => console.log(`Resend OTP delivered to ${email} via ${result.method}`))
      .catch((error) => console.error(`Email failed:`, error.message));

    res.status(200).json({
      message: "New OTP sent to your email successfully",
      expiresIn: 10,
    });
  } catch (error) {
    console.error(error, "Error in resendOTP");
    res.status(500).json({ error: "Server error" });
  }
}

// ====================================
// FORGOT PASSWORD
// ====================================

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { passwordReset: true },
    });

    if (!user) {
      return res.status(200).json({
        message:
          "If this email exists, you will receive a password reset OTP.",
      });
    }

    if (user.passwordReset) {
      const now = new Date();
      if (now > user.passwordReset.expiresAt) {
        await prisma.passwordReset.delete({
          where: { email },
        });
      } else {
        const timeLeft = Math.ceil(
          (user.passwordReset.expiresAt - now) / 1000 / 60
        );
        return res.status(429).json({
          error: `A password reset OTP was recently sent. Please try again after ${timeLeft} minute(s).`,
          retryAfter: timeLeft,
        });
      }
    }

    const otp = generateOTP();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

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

    console.log(`Password reset OTP generated for ${email}: ${otp}`);

    const mailOptions = {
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
    };

    sendEmail(mailOptions)
      .then((result) => console.log(`Password reset OTP sent to ${email} via ${result.method}`))
      .catch((error) => console.error(`Email failed:`, error.message));

    res.status(200).json({
      message: "If this email exists, you will receive a password reset OTP.",
      expiresIn: 10,
    });
  } catch (error) {
    console.error(error, "Error in forgotPassword");
    res.status(500).json({ error: "Server error" });
  }
}

// ====================================
// RESET PASSWORD
// ====================================

async function resetPassword(req, res) {
  try {
    console.log(req.body);
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res
        .status(400)
        .json({ error: "Email, OTP, and new password are required" });
    }

    if (newPassword.length < 6) {
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { passwordReset: true },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (!user.passwordReset) {
      return res.status(400).json({
        error: "No password reset request found. Please request a new OTP.",
      });
    }

    const now = new Date();
    if (now > user.passwordReset.expiresAt) {
      await prisma.passwordReset.delete({
        where: { email },
      });
      return res
        .status(400)
        .json({ error: "OTP has expired. Please request a new one." });
    }

    if (user.passwordReset.otp !== otp) {
      return res.status(400).json({ error: "Invalid OTP. Please try again." });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(newPassword, salt);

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

    console.log(`Password reset successful for ${email}`);

    const mailOptions = {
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
    };

    sendEmail(mailOptions)
      .then((result) => console.log(`Password change confirmation sent to ${email} via ${result.method}`))
      .catch((error) => console.error(`Email failed:`, error.message));

    return res.status(200).json({
      message:
        "Password reset successfully. You can now login with your new password.",
      success: true,
    });
  } catch (error) {
    console.error(error, "Error in resetPassword");
    res.status(500).json({ error: "Server error" });
  }
}

// ====================================
// RESEND PASSWORD RESET OTP
// ====================================

async function resendPasswordResetOTP(req, res) {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { passwordReset: true },
    });

    if (!user) {
      return res.status(200).json({
        message:
          "If this email exists, you will receive a password reset OTP.",
      });
    }

    if (user.passwordReset) {
      const now = new Date();
      const expiresAt = new Date(user.passwordReset.expiresAt);

      if (now < expiresAt) {
        const timeLeft = Math.ceil((expiresAt - now) / 1000 / 60);
        return res.status(429).json({
          error: `An OTP was recently sent. Please try again after ${timeLeft} minute(s).`,
          retryAfter: timeLeft,
        });
      }
    }

    const otp = generateOTP();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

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

    console.log(`New password reset OTP generated for ${email}: ${otp}`);

    const mailOptions = {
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
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">This is an automated message, please do not reply.</p>
        </div>
      `,
    };

    sendEmail(mailOptions)
      .then((result) => console.log(`New password reset OTP sent to ${email} via ${result.method}`))
      .catch((error) => console.error(`Email failed:`, error.message));

    res.status(200).json({
      message: "New OTP sent to your email successfully",
      expiresIn: 10,
    });
  } catch (error) {
    console.error(error, "Error in resendPasswordResetOTP");
    res.status(500).json({ error: "Server error" });
  }
}

// ====================================
// EXPORTS
// ====================================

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
  resendPasswordResetOTP,
};