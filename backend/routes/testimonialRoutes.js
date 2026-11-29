const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/user");
const Testimonial = require("../models/Testimonial");

const router = express.Router();

router.get("/", async (req, res) => {
    try {
        const testimonials = await Testimonial.find()
            .populate("customer", "name username")
            .sort({ createdAt: -1 })
            .limit(30)
            .lean();
        res.json(testimonials.map(item => ({
            id: item._id,
            customerId: item.customer?._id,
            comment: item.comment,
            name: item.customer?.name || item.customer?.username || "FarmHub Customer",
            createdAt: item.createdAt
        })));
    } catch (error) {
        console.error("Error loading testimonials:", error);
        res.status(500).json({ message: "Unable to load customer comments." });
    }
});

router.delete("/:testimonialId", async (req, res) => {
    try {
        const { testimonialId } = req.params;
        const { customerId } = req.body;

        if (!mongoose.isValidObjectId(testimonialId) || !mongoose.isValidObjectId(customerId)) {
            return res.status(400).json({ message: "Please sign in to delete your comment." });
        }

        const customer = await User.findOne({ _id: customerId, role: "customer" }).select("_id");
        if (!customer) {
            return res.status(403).json({ message: "Only customer accounts can delete comments." });
        }

        const testimonial = await Testimonial.findById(testimonialId).select("customer");
        if (!testimonial) {
            return res.status(404).json({ message: "This comment could not be found." });
        }
        if (testimonial.customer.toString() !== customer._id.toString()) {
            return res.status(403).json({ message: "You can only delete your own comments." });
        }

        await testimonial.deleteOne();
        return res.json({ message: "Your comment was deleted." });
    } catch (error) {
        console.error("Error deleting testimonial:", error);
        return res.status(500).json({ message: "Unable to delete your comment. Please try again." });
    }
});

router.post("/", async (req, res) => {
    try {
        const { customerId, comment } = req.body;
        const text = typeof comment === "string" ? comment.trim() : "";
        if (!mongoose.isValidObjectId(customerId)) {
            return res.status(400).json({ message: "Please sign in to share a comment." });
        }
        if (text.length < 3 || text.length > 500) {
            return res.status(400).json({ message: "Your comment must be between 3 and 500 characters." });
        }

        const customer = await User.findOne({ _id: customerId, role: "customer" }).select("_id");
        if (!customer) {
            return res.status(403).json({ message: "Only customer accounts can post comments." });
        }

        const testimonial = await Testimonial.create({ customer: customer._id, comment: text });
        res.status(201).json({ message: "Thanks for sharing your experience!", id: testimonial._id });
    } catch (error) {
        console.error("Error saving testimonial:", error);
        res.status(500).json({ message: "Unable to post your comment. Please try again." });
    }
});

module.exports = router;
