// =========================
// Imports
// =========================
const express = require("express");
const router = express.Router();
const pool = require("../db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

// =========================
// Register
// =========================
router.post("/register", async (req, res) => {
  const { username, password, email } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query("INSERT INTO users (username, password, email) VALUES (?, ?, ?)", [
      username,
      hashedPassword,
      email,
    ]);
    res.json({ success: true, message: "User registered" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Registration failed" });
  }
});

// =========================
// Login
// =========================
router.post("/login", async (req, res) => {
  const { username, password } = req.body;
  try {
    const [rows] = await pool.query("SELECT * FROM users WHERE username = ?", [
      username,
    ]);

    if (rows.length === 0) {
      return res.status(400).json({ success: false, error: "Invalid credentials" });
    }

    const user = rows[0];
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ success: false, error: "Invalid credentials" });
    }

    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    res.json({ success: true, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Login failed" });
  }
});

// =========================
// Test Route
// =========================
router.get("/test", (req, res) => {
  res.send("Auth route working ✅");
});

// =========================
// Forgot Password
// =========================
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  try {
    const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    if (rows.length === 0) {
      return res.status(400).json({ success: false, error: "User not found" });
    }

    const resetToken = crypto.randomBytes(20).toString("hex");
    const expires = new Date(Date.now() + 3600000); // 1 hour

    await pool.query("UPDATE users SET reset_token = ?, reset_expires = ? WHERE email = ?", [
      resetToken,
      expires,
      email,
    ]);

    // Send email via Gmail
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: "villaruelnino191@gmail.com",
        pass: "tcsnawzdurajvftp",
      },
    });

    const mailOptions = {
      from: '"My App" <villaruelnino191@gmail.com>',
      to: email,
      subject: "Password Reset",
      text: `Use this token to reset your password: ${resetToken}`,
      html: `<p>Use this token to reset your password:</p><h3>${resetToken}</h3>`,
    };

    await transporter.sendMail(mailOptions);

    res.json({ success: true, message: "Reset token sent to your email" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Forgot password failed" });
  }
});


// =========================
// Reset Password
// =========================
router.post("/reset-password", async (req, res) => {
  const { email, resetToken, password } = req.body;
  try {
    const [rows] = await pool.query(
      "SELECT * FROM users WHERE email = ? AND reset_token = ? AND reset_expires > NOW()",
      [email, resetToken]
    );
    if (rows.length === 0) {
      return res.status(400).json({ success: false, error: "Invalid token or expired" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.query(
      "UPDATE users SET password = ?, reset_token = NULL, reset_expires = NULL WHERE email = ?",
      [hashedPassword, email]
    );

    res.json({ success: true, message: "Password reset successful" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Reset password failed" });
  }
});


// =========================
// Middleware - JWT Auth
// =========================
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return res.sendStatus(401);

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
}

// =========================
// Change Password
// =========================
router.post("/change-password", authenticateToken, async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  try {
    const [rows] = await pool.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
    if (rows.length === 0) {
      return res.status(400).json({ success: false, error: "User not found" });
    }

    const user = rows[0];
    const validPassword = await bcrypt.compare(oldPassword, user.password);
    if (!validPassword) {
      return res.status(400).json({ success: false, error: "Old password is incorrect" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password = ? WHERE id = ?", [hashedPassword, user.id]);

    res.json({ success: true, message: "Password changed successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Change password failed" });
  }
});

// ======================= PROFILE MANAGEMENT =======================
// View Profile (protected)
router.get("/profile", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, username, email, created_at FROM users WHERE id = ?",
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    res.json({ success: true, user: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Failed to fetch profile" });
  }
});

router.post("/google-login", async (req, res) => {
  const { email, name } = req.body;

  try {
    // check if user exists
    const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);

    let user;
    if (rows.length === 0) {
      // create user without password
      const [result] = await pool.query(
        "INSERT INTO users (username, email, password) VALUES (?, ?, ?)",
        [name, email, ""] // empty password for OAuth
      );
      user = { id: result.insertId, username: name, email };
    } else {
      user = rows[0];
    }

    // issue JWT
    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    res.json({
      success: true,
      token,
      user: { id: user.id, username: user.username, email: user.email },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Google login failed" });
  }
});

// Update Profile (protected)
router.put("/update-profile", authenticateToken, async (req, res) => {
  const { username, email } = req.body;
  try {
    // Update username and email in DB
    await pool.query(
      "UPDATE users SET username = ?, email = ? WHERE id = ?",
      [username, email, req.user.id]
    );

    res.json({ success: true, message: "Profile updated successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Failed to update profile" });
  }
});

// ======================= DELETE ACCOUNT =======================
// Delete user account (protected)
router.delete("/delete-account", authenticateToken, async (req, res) => {
  try {
    // Delete user by ID
    await pool.query("DELETE FROM users WHERE id = ?", [req.user.id]);

    res.json({ success: true, message: "Account deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Failed to delete account" });
  }
});

// =========================
// Export
// =========================
module.exports = router;
