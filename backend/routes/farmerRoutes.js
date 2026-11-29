const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/user");
const Product = require("../models/product");

const router = express.Router();

// Get all registered farmers
router.get("/", async (req, res) => {
    try {
        const farmers = await User.find(
            { role: "farmer" },
            "name username location profileImage"
        ).sort({ createdAt: -1 }).lean();

        const categoriesByFarmer = await Product.aggregate([
            { $match: { farmer: { $in: farmers.map(farmer => farmer._id) } } },
            {
                $group: {
                    _id: "$farmer",
                    categories: { $addToSet: "$category" },
                    productCount: { $sum: 1 }
                }
            }
        ]);

        const productInfo = new Map(categoriesByFarmer.map(item => [
            String(item._id),
            {
                categories: (item.categories || []).filter(Boolean).sort((a, b) => a.localeCompare(b)),
                productCount: item.productCount || 0
            }
        ]));

        res.json(farmers.map(farmer => ({
            ...farmer,
            ...(productInfo.get(String(farmer._id)) || { categories: [], productCount: 0 })
        })));
    } catch (error) {
        console.error("Error fetching farmers:", error);
        res.status(500).json({
            message: "Failed to fetch farmers."
        });
    }
});

// Get products of a specific farmer
router.get("/:farmerId/products", async (req, res) => {
    try {
        const { farmerId } = req.params;

        if (!mongoose.isValidObjectId(farmerId)) {
            return res.status(400).json({
                message: "Invalid farmer ID."
            });
        }

        const farmer = await User.findOne({
            _id: farmerId,
            role: "farmer"
        }).select("name username location categories");

        if (!farmer) {
            return res.status(404).json({
                message: "Farmer not found."
            });
        }

        const products = await Product.find({
            farmer: farmer._id
        }).select("id name image price category unit quantity");

        res.json({ farmer, products });
    } catch (error) {
        console.error("Error fetching farmer products:", error);
        res.status(500).json({
            message: "Failed to fetch farmer products."
        });
    }
});

module.exports = router;
