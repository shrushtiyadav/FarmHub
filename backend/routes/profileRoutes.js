const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/user");
const { upload, deleteLegacyUpload } = require("../middleware/upload");
const { uploadImageToCloudinary, deleteCloudinaryImage } = require("../config/cloudinary");

const router = express.Router();

// Get user profile
router.get("/:userId", async (req, res) => {
    try {
        const { userId } = req.params;

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        const user = await User.findById(userId).select(
            "name username email role phone address location categories profileImage createdAt"
        );

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        res.json({
            message: "Profile fetched successfully!",
            user
        });
    } catch (error) {
        console.error("Profile fetching error:", error);
        res.status(500).json({
            message: "Unable to fetch profile."
        });
    }
});

// Update user profile
router.put("/:userId", async (req, res) => {
    try {
        const { userId } = req.params;
        const { name, username, email, phone, address } = req.body;

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        if (!name || !name.trim()) {
            return res.status(400).json({
                message: "Full name is required."
            });
        }

        const normalizedUsername = typeof username === "string" ? username.trim() : "";
        const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

        if (normalizedUsername.length < 3 || normalizedUsername.length > 30) {
            return res.status(400).json({ message: "Username must be between 3 and 30 characters." });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({ message: "Please enter a valid email address." });
        }

        const conflictingUser = await User.findOne({
            _id: { $ne: userId },
            $or: [{ username: normalizedUsername }, { email: normalizedEmail }]
        }).select("username email");

        if (conflictingUser) {
            const message = conflictingUser.username === normalizedUsername
                ? "That username is already in use. Please choose another."
                : "That email is already in use. Please use another email address.";
            return res.status(409).json({ message });
        }

        if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) {
            return res.status(400).json({
                message: "Please enter a valid phone number."
            });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            {
                $set: {
                    name: name.trim(),
                    username: normalizedUsername,
                    email: normalizedEmail,
                    phone: phone ? phone.trim() : "",
                    address: address ? address.trim() : ""
                }
            },
            {
                new: true,
                runValidators: true
            }
        ).select(
            "name username email role phone address location categories profileImage createdAt"
        );

        if (!updatedUser) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        res.json({
            message: "Profile updated successfully!",
            user: updatedUser
        });
    } catch (error) {
        console.error("Profile update error:", error);

        if (error && error.code === 11000) {
            const duplicateField = Object.keys(error.keyPattern || {})[0];
            return res.status(409).json({
                message: duplicateField === "username"
                    ? "That username is already in use. Please choose another."
                    : "That email is already in use. Please use another email address."
            });
        }

        res.status(500).json({
            message: "Unable to update profile."
        });
    }
});

// Upload profile photo
router.put("/:userId/photo", upload.single("profileImage"), async (req, res) => {
    let uploadedImage = null;
    let profileSaved = false;

    try {
        const { userId } = req.params;

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        if (!req.file) {
            return res.status(400).json({
                message: "Please select a profile image."
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        const oldImage = user.profileImage;
        const oldImagePublicId = user.profileImagePublicId;
        uploadedImage = await uploadImageToCloudinary(req.file, "farmhub/profiles");

        user.profileImage = uploadedImage.secure_url;
        user.profileImagePublicId = uploadedImage.public_id;

        await user.save();
        profileSaved = true;

        if (oldImagePublicId && oldImagePublicId !== uploadedImage.public_id) {
            await deleteCloudinaryImage(oldImagePublicId);
        } else if (oldImage && !/^https?:\/\//i.test(oldImage)) {
            await deleteLegacyUpload(oldImage);
        }

        res.json({
            message: "Profile photo uploaded successfully!",
            profileImage: user.profileImage,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                profileImage: user.profileImage
            }
        });
    } catch (error) {
        console.error("Profile image upload error:", error);
        if (uploadedImage && !profileSaved) await deleteCloudinaryImage(uploadedImage.public_id);

        const status = error.message?.includes("Cloudinary is not configured") ? 503 : 500;

        res.status(status).json({
            message: status === 503 ? error.message : "Unable to upload profile photo. Please try again."
        });
    }
});

// Remove profile photo
router.delete("/:userId/photo", async (req, res) => {
    try {
        const { userId } = req.params;

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(400).json({ message: "Invalid user ID." });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        const oldImage = user.profileImage;
        const oldImagePublicId = user.profileImagePublicId;
        user.profileImage = "";
        user.profileImagePublicId = "";
        await user.save();

        if (oldImagePublicId) await deleteCloudinaryImage(oldImagePublicId);
        else await deleteLegacyUpload(oldImage);

        return res.json({
            message: "Profile photo removed successfully.",
            profileImage: "",
            user: { id: user._id, profileImage: "" }
        });
    } catch (error) {
        console.error("Profile photo removal error:", error);
        return res.status(500).json({ message: "Unable to remove profile photo." });
    }
});

module.exports = router;
