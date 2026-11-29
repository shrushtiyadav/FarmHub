const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/user");
const Product = require("../models/product");
const { productImageUpload, deleteLegacyUpload } = require("../middleware/upload");
const { uploadImageToCloudinary, deleteCloudinaryImage } = require("../config/cloudinary");

const router = express.Router();

// Update a product only when it belongs to the requesting farmer account.
router.patch("/farmer/products/:productId", productImageUpload.single("productImage"), async (req, res) => {
    let uploadedImage = null;
    let productSaved = false;
    try {
        const { farmerId, name, price, category, unit, quantity } = req.body;
        const { productId } = req.params;

        if (!mongoose.isValidObjectId(farmerId) || !mongoose.isValidObjectId(productId)) {
            return res.status(400).json({ message: "Invalid farmer or product ID." });
        }

        const farmer = await User.findOne({ _id: farmerId, role: "farmer" });
        if (!farmer) return res.status(403).json({ message: "Only the product's farmer can edit it." });

        const product = await Product.findOne({ _id: productId, farmer: farmer._id });
        if (!product) return res.status(404).json({ message: "Product not found in your farmer account." });

        const parsedPrice = Number(price);
        const parsedQuantity = Number(quantity);
        if (!name?.trim() || !category?.trim() || !unit?.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0 || !Number.isFinite(parsedQuantity) || parsedQuantity < 0) {
            return res.status(400).json({ message: "Enter a name, category, unit, price above zero, and quantity of zero or more." });
        }

        const oldImage = product.image;
        const oldImagePublicId = product.imagePublicId;
        if (req.file) uploadedImage = await uploadImageToCloudinary(req.file, "farmhub/products");

        product.name = name.trim();
        product.category = category.trim();
        product.unit = unit.trim();
        product.price = parsedPrice;
        product.quantity = parsedQuantity;
        if (uploadedImage) {
            product.image = uploadedImage.secure_url;
            product.imagePublicId = uploadedImage.public_id;
        }
        await product.save();
        productSaved = true;

        if (uploadedImage && oldImagePublicId && oldImagePublicId !== uploadedImage.public_id) {
            await deleteCloudinaryImage(oldImagePublicId);
        } else if (uploadedImage && oldImage && !/^https?:\/\//i.test(oldImage)) {
            await deleteLegacyUpload(oldImage);
        }

        res.json({ message: "Product updated successfully.", product });
    } catch (error) {
        console.error("Error updating farmer product:", error);
        if (uploadedImage && !productSaved) await deleteCloudinaryImage(uploadedImage.public_id);
        const status = error.message?.includes("Cloudinary is not configured") ? 503 : 500;
        res.status(status).json({ message: status === 503 ? error.message : "Failed to update product. Please try again." });
    }
});

// Add product for a registered farmer
router.post("/products", productImageUpload.single("productImage"), async (req, res) => {
    let uploadedImage = null;
    let productSaved = false;
    try {
        const {
            farmerId,
            name,
            price,
            category,
            unit,
            quantity
        } = req.body;

        if (
            !farmerId ||
            !name?.trim() ||
            !category ||
            !unit ||
            price === undefined ||
            quantity === undefined ||
            !req.file
        ) {
            return res.status(400).json({
                message: "Please fill in all product details and upload a product photo."
            });
        }

        if (!mongoose.isValidObjectId(farmerId)) {
            return res.status(400).json({
                message: "Invalid farmer account. Please log in again."
            });
        }

        const farmer = await User.findOne({
            _id: farmerId,
            role: "farmer"
        });

        if (!farmer) {
            return res.status(403).json({
                message: "Only registered farmers can add products."
            });
        }

        const parsedPrice = Number(price);
        const parsedQuantity = Number(quantity);

        if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
            return res.status(400).json({
                message: "Price must be greater than zero."
            });
        }

        if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
            return res.status(400).json({
                message: "Quantity must be greater than zero."
            });
        }

        const lastProduct = await Product.findOne().sort({ id: -1 });
        const nextId = lastProduct ? lastProduct.id + 1 : 1;

        uploadedImage = await uploadImageToCloudinary(req.file, "farmhub/products");

        const newProduct = await Product.create({
            id: nextId,
            farmer: farmer._id,
            name: name.trim(),
            image: uploadedImage.secure_url,
            imagePublicId: uploadedImage.public_id,
            price: parsedPrice,
            category,
            unit,
            quantity: parsedQuantity
        });
        productSaved = true;

        res.status(201).json({
            message: "Product added successfully!",
            product: newProduct
        });
    } catch (error) {
        console.error("Error adding product:", error);
        if (uploadedImage && !productSaved) await deleteCloudinaryImage(uploadedImage.public_id);

        let message = error.message || "Failed to add product.";
        if (error.code === 11000) {
            message = "A product ID conflict occurred. Please try adding the product again.";
        } else if (["MongoServerSelectionError", "MongooseServerSelectionError", "MongoNotConnectedError"].includes(error.name)) {
            message = "The database is unavailable. Check the backend's MongoDB connection and try again.";
        }

        const status = message.includes("Cloudinary is not configured") ? 503 : 500;
        res.status(status).json({ message });
    }
});

// Get all products
router.get("/products", async (req, res) => {
    try {
        const products = await Product.find()
            .populate("farmer", "name username location")
            .sort({ id: 1 });

        res.json(products);
    } catch (error) {
        console.error("Error fetching products:", error);
        res.status(500).json({
            message: "Failed to fetch products."
        });
    }
});

module.exports = router;
