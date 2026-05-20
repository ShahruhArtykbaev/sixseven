const express = require("express");
const router = express.Router();

const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");

const User = require("../models/User");


// ================= SEND OTP =================

router.post("/send-otp", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "Email обязателен",
      });
    }

    // Генерация OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Время жизни OTP (5 минут)
    const otpExpires = new Date(Date.now() + 5 * 60 * 1000);

    // Ищем пользователя
    let user = await User.findOne({ email });

    // Если нет — создаем
    if (!user) {
      user = new User({ email });
    }

    // Сохраняем OTP
    user.otp = otp;
    user.otpExpires = otpExpires;

    await user.save();

    // Отправка email
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: "Ваш OTP код",
      text: `Ваш код подтверждения: ${otp}`,
    });

    res.json({
      message: "OTP отправлен",
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});


// ================= VERIFY OTP =================

router.post("/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        message: "Пользователь не найден",
      });
    }

    // Проверка OTP
    if (user.otp !== otp) {
      return res.status(400).json({
        message: "Неверный OTP",
      });
    }

    // Проверка времени
    if (user.otpExpires < new Date()) {
      return res.status(400).json({
        message: "OTP истек",
      });
    }

    // Активация пользователя
    user.isVerified = true;

    // Очистка OTP
    user.otp = null;
    user.otpExpires = null;

    await user.save();

    // JWT токен
    const token = jwt.sign(
      {
        id: user._id,
        email: user.email,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    res.json({
      message: "OTP подтвержден",
      token,
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

module.exports = router;