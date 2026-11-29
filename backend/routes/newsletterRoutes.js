const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/user");
const Subscription = require("../models/Subscription");

const router = express.Router();

router.post("/subscribe", async (req, res) => {
    try {
        const userId = String(req.body?.userId || "");
        if (!mongoose.isValidObjectId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Please log in to subscribe to FarmHub updates."
            });
        }

        const user = await User.findById(userId).select("email");
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Please log in to subscribe to FarmHub updates."
            });
        }

        // Subscribe the account's verified email rather than an arbitrary address.
        const email = String(user.email || "").trim().toLowerCase();
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        const existingSubscription = await Subscription.findOne({ email });

        if (existingSubscription) {
            return res.status(409).json({
                success: false,
                message: "This email is already subscribed!"
            });
        }

        await Subscription.create({ email });

        return res.status(201).json({
            success: true,
            message: "Thank you! You have successfully subscribed."
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This email is already subscribed!"
            });
        }

        console.error("Newsletter Error:", error);

        return res.status(500).json({
            success: false,
            message: "Something went wrong. Please try again."
        });
    }
});

module.exports = router;
