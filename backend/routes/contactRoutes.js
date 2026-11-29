const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/user");
const ContactMessage = require("../models/ContactMessage");

const router = express.Router();

router.post("/", async (req, res) => {
    try {
        const userId = String(req.body?.userId || "");
        const message = String(req.body?.message || "").trim();
        if (!mongoose.isValidObjectId(userId)) {
            return res.status(401).json({ message: "Please log in to send us a message." });
        }

        const user = await User.findById(userId).select("name username email");
        if (!user) {
            return res.status(401).json({ message: "Please log in to send us a message." });
        }

        const name = String(user.name || user.username || "").trim();
        const email = String(user.email || "").trim().toLowerCase();
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!name || name.length > 100) {
            return res.status(400).json({ message: "Please enter your name (up to 100 characters)." });
        }
        if (!emailPattern.test(email) || email.length > 254) {
            return res.status(400).json({ message: "Please enter a valid email address." });
        }
        if (!message || message.length > 5000) {
            return res.status(400).json({ message: "Please enter a message (up to 5000 characters)." });
        }

        await ContactMessage.create({ name, email, message });
        return res.status(201).json({
            success: true,
            message: "Thank you. Your message has been saved."
        });
    } catch (error) {
        console.error("Contact message save error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to save your message. Please try again."
        });
    }
});

module.exports = router;
