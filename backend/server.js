const multer = require("multer");
const path = require("path");
const fs = require("fs");

const User = require("./models/user");
const Product = require("./models/product");
const Order = require("./models/order");

const Subscription = require("./models/Subscription");
const ContactMessage = require("./models/ContactMessage");
const Testimonial = require("./models/Testimonial");

const bcrypt = require("bcryptjs");
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const cloudinary = require("cloudinary").v2;
const { Readable } = require("stream");

const app = express();
const PORT = process.env.PORT || 5001;

// =========================================
// MIDDLEWARE
// =========================================

app.use(cors());
app.use(express.json());

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// =========================================
// CUSTOMER TESTIMONIALS
// =========================================

app.get("/api/testimonials", async (req, res) => {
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

app.delete("/api/testimonials/:testimonialId", async (req, res) => {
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

app.post("/api/testimonials", async (req, res) => {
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


// =========================================
// PROFILE IMAGE UPLOAD CONFIGURATION
// =========================================

const uploadDirectory = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

// Make uploaded images publicly accessible
app.use("/uploads", express.static(uploadDirectory));

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 2 * 1024 * 1024
    },

    fileFilter: function (req, file, cb) {

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only JPG, PNG and WEBP images are allowed."));
        }

    }

});

const productImageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
        if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Product photos must be JPG, PNG, or WEBP images."));
        }
    }
});

function uploadImageToCloudinary(file, folder) {
    if (!file?.buffer) {
        return Promise.reject(new Error("Please select an image to upload."));
    }

    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
        return Promise.reject(new Error("Cloudinary is not configured. Add its credentials to the backend environment variables."));
    }

    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            { folder, resource_type: "image" },
            (error, result) => {
                if (error) return reject(error);
                resolve(result);
            }
        );

        Readable.from([file.buffer]).pipe(uploadStream);
    });
}

async function deleteCloudinaryImage(publicId) {
    if (!publicId || !process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) return;
    try {
        await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
    } catch (error) {
        console.error("Cloudinary image cleanup error:", error.message);
    }
}

async function deleteLegacyUpload(imagePath) {
    if (!imagePath || /^https?:\/\//i.test(imagePath)) return;
    const filename = path.basename(imagePath);
    if (!filename) return;
    try {
        await fs.promises.unlink(path.join(uploadDirectory, filename));
    } catch (error) {
        if (error.code !== "ENOENT") console.error("Legacy image cleanup error:", error.message);
    }
}


// =========================================
// GET ALL REGISTERED FARMERS
// =========================================

app.get("/api/farmers", async (req, res) => {

    try {

        const farmers = await User.find(
            { role: "farmer" },
            "name username location profileImage"
        ).sort({ createdAt: -1 }).lean();

        const categoriesByFarmer = await Product.aggregate([
            { $match: { farmer: { $in: farmers.map(farmer => farmer._id) } } },
            { $group: {
                _id: "$farmer",
                categories: { $addToSet: "$category" },
                productCount: { $sum: 1 }
            } }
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


// =========================================
// REGISTER A NEW USER
// =========================================

app.post("/api/auth/register", async (req, res) => {

    try {

        const {
            name,
            username,
            email,
            password,
            role,
            location,
            categories
        } = req.body;

        if (!name || !username || !email || !password) {

            return res.status(400).json({
                message: "Please fill in all required fields."
            });

        }

        if (password.length < 8) {

            return res.status(400).json({
                message: "Password must contain at least 8 characters."
            });

        }

        if (role && !["customer", "farmer"].includes(role)) {

            return res.status(400).json({
                message: "Invalid account role."
            });

        }

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedUsername = username.trim();

        const existingUser = await User.findOne({

            $or: [
                { email: normalizedEmail },
                { username: normalizedUsername }
            ]

        });

        if (existingUser) {

            return res.status(409).json({
                message: "Email or username is already registered."
            });

        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const newUser = await User.create({

            name: name.trim(),
            username: normalizedUsername,
            email: normalizedEmail,
            password: hashedPassword,
            role: role || "customer",
            location: location || "",
            categories: categories || ""

        });

        res.status(201).json({

            message: "Account created successfully!",

            user: {
                id: newUser._id,
                name: newUser.name,
                username: newUser.username,
                email: newUser.email,
                role: newUser.role
            }

        });

    } catch (error) {

        console.error("Registration error:", error);

        res.status(500).json({
            message: "Registration failed. Please try again."
        });

    }

});


// =========================================
// LOGIN USER
// =========================================

app.post("/api/auth/login", async (req, res) => {

    try {

        const { email, password } = req.body;

        if (!email || !password) {

            return res.status(400).json({
                message: "Please enter your email and password."
            });

        }

        const user = await User.findOne({

            email: email.trim().toLowerCase()

        });

        if (!user) {

            return res.status(401).json({
                message: "Invalid email or password."
            });

        }

        const passwordMatches = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatches) {

            return res.status(401).json({
                message: "Invalid email or password."
            });

        }

        res.json({

            message: "Login successful!",

            user: {
                id: user._id,
                name: user.name,
                username: user.username,
                email: user.email,
                role: user.role,
                profileImage: user.profileImage || ""
            }

        });

    } catch (error) {

        console.error("Login error:", error);

        res.status(500).json({
            message: "Login failed. Please try again."
        });

    }

});


// =========================================
// FARMHUB PROFILE MANAGEMENT
// =========================================


// -----------------------------------------
// GET USER PROFILE
// -----------------------------------------

app.get("/api/profile/:userId", async (req, res) => {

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


// -----------------------------------------
// UPDATE USER PROFILE
// -----------------------------------------

app.put("/api/profile/:userId", async (req, res) => {

    try {

        const { userId } = req.params;

        const {
            name,
            username,
            email,
            phone,
            address
        } = req.body;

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


// -----------------------------------------
// UPLOAD PROFILE PHOTO
// -----------------------------------------

app.put(
    "/api/profile/:userId/photo",

    upload.single("profileImage"),

    async (req, res) => {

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

    }

);


// =========================================
// GET PRODUCTS OF A SPECIFIC FARMER
// =========================================

app.get("/api/farmers/:farmerId/products", async (req, res) => {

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

// Update a product only when it belongs to the requesting farmer account.
app.patch("/api/farmer/products/:productId", productImageUpload.single("productImage"), async (req, res) => {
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


// =========================================
// ADD PRODUCT FOR A REGISTERED FARMER
// =========================================

app.post("/api/products", productImageUpload.single("productImage"), async (req, res) => {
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
        res.status(status).json({
            message
        });

    }

});


// =========================================
// GET ALL PRODUCTS
// =========================================

app.get("/api/products", async (req, res) => {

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


// =========================================
// PLACE CUSTOMER ORDER
// =========================================

app.post("/api/orders", async (req, res) => {
    try {

        const {
            customerId,
            customerName,
            phone,
            address,
            items
        } = req.body;

        if (
            !customerId ||
            !customerName?.trim() ||
            !phone?.trim() ||
            !address?.trim() ||
            !Array.isArray(items) ||
            items.length === 0
        ) {

            return res.status(400).json({
                message: "Please provide all checkout details."
            });

        }

        if (!mongoose.isValidObjectId(customerId)) {

            return res.status(400).json({
                message: "Invalid customer account. Please log in again."
            });

        }

        const customer = await User.findOne({

            _id: customerId,
            role: "customer"

        });

        if (!customer) {

            return res.status(403).json({
                message: "Only customer accounts can place orders."
            });

        }

        const orderItems = [];

        let totalAmount = 0;

        // Validate products and stock
        for (const item of items) {

            if (
                !mongoose.isValidObjectId(item.productId) ||
                !Number.isInteger(Number(item.quantity)) ||
                Number(item.quantity) < 1
            ) {

                return res.status(400).json({
                    message: "Invalid product or quantity in cart."
                });

            }

            const product = await Product.findById(item.productId)
                .populate("farmer", "name username");

            if (!product) {

                return res.status(404).json({
                    message: "A product in your cart no longer exists."
                });

            }

            const requestedQuantity = Number(item.quantity);

            if (product.quantity < requestedQuantity) {

                return res.status(400).json({
                    message: `Insufficient stock for ${product.name}. Available: ${product.quantity}.`
                });

            }

            orderItems.push({

                productId: product._id,
                farmerId: product.farmer?._id || product.farmer,
                farmerName: product.farmer?.name || product.farmer?.username || "FarmHub Farmer",
                productName: product.name,
                productImage: product.image || "",
                price: product.price,
                quantity: requestedQuantity,
                unit: product.unit,
                status: "Pending",
                stockDeducted: false

            });

            totalAmount += product.price * requestedQuantity;

        }

        // Save order in MongoDB
        const newOrder = await Order.create({

            customerId: customer._id,
            customerName: customerName.trim(),
            phone: phone.trim(),
            address: address.trim(),
            items: orderItems,
            totalAmount

        });

        res.status(201).json({

            message: "Order placed successfully!",
            order: newOrder

        });

    } catch (error) {

        console.error("Order error:", error);

        res.status(500).json({

            message: error.message || "Unable to place your order."

        });

    }

});


// =========================================
// GET CUSTOMER ORDERS
// =========================================

app.get("/api/orders/:customerId", async (req, res) => {

    try {

        const { customerId } = req.params;

        if (!mongoose.isValidObjectId(customerId)) {

            return res.status(400).json({
                message: "Invalid customer ID."
            });

        }

        const orders = await Order.find({

            customerId

        }).sort({ createdAt: -1 });

        const productIds = [...new Set(
            orders.flatMap(order => order.items.map(item => String(item.productId)))
        )];
        const products = await Product.find({ _id: { $in: productIds } })
            .select("image farmer")
            .populate("farmer", "name username");
        const productsById = new Map(products.map(product => [String(product._id), product]));
        const farmerIds = [...new Set(
            orders.flatMap(order => order.items.map(item => String(item.farmerId)))
        )];
        const farmers = await User.find({ _id: { $in: farmerIds } }).select("name username");
        const farmersById = new Map(farmers.map(farmer => [String(farmer._id), farmer]));

        res.json(orders.map(order => {
            const distinctFarmerCount = new Set(order.items.map(item => String(item.farmerId))).size;
            const legacyItemStatus = order.status === "Cancelled"
                ? "Cancelled"
                : (distinctFarmerCount > 1 && order.status !== "Pending" ? "Pending" : order.status || "Pending");
            const items = order.items.map(item => {
                const product = productsById.get(String(item.productId));
                const farmer = farmersById.get(String(item.farmerId));
                return {
                    ...item.toObject(),
                    status: item.status || legacyItemStatus,
                    farmerName: item.farmerName || product?.farmer?.name || product?.farmer?.username || farmer?.name || farmer?.username || "FarmHub Farmer",
                    productImage: item.productImage || product?.image || ""
                };
            });
            const normalizedStatuses = [...new Set(items.map(item =>
                String(item.status).toLowerCase() === "confirmed" ? "Accepted" : item.status
            ))];

            return {
                ...order.toObject(),
                status: normalizedStatuses.length === 1 ? normalizedStatuses[0] : "Multiple statuses",
                canCancel: order.status === "Pending" && items.every(item => item.status === "Pending"),
                items
            };
        }));

    } catch (error) {

        console.error("Error fetching orders:", error);

        res.status(500).json({
            message: "Failed to fetch customer orders."
        });

    }

});


// A customer may cancel only while the order is still Pending.
app.patch("/api/orders/:orderId/cancel", async (req, res) => {
    try {
        const { orderId } = req.params;
        const { customerId } = req.body;

        if (!mongoose.isValidObjectId(orderId) || !mongoose.isValidObjectId(customerId)) {
            return res.status(400).json({ message: "Invalid order or customer ID." });
        }

        const customer = await User.findOne({ _id: customerId, role: "customer" });
        if (!customer) {
            return res.status(403).json({ message: "Only the customer who placed this order can cancel it." });
        }

        // Atomic status check prevents a cancellation racing with farmer acceptance.
        const order = await Order.findOneAndUpdate(
            {
                _id: orderId,
                customerId: customer._id,
                status: "Pending",
                // Legacy items may not have item.status. Any explicit item
                // status beyond Pending means at least one farmer has started.
                items: { $not: { $elemMatch: { status: { $exists: true, $ne: "Pending" } } } }
            },
            { $set: { status: "Cancelled", "items.$[].status": "Cancelled" } },
            { new: true, runValidators: true }
        );

        if (!order) {
            const existingOrder = await Order.findOne({ _id: orderId, customerId: customer._id });
            if (!existingOrder) {
                return res.status(404).json({ message: "Order not found." });
            }
            return res.status(409).json({ message: "This order can only be cancelled before the farmer accepts it." });
        }

        return res.json({ message: "Order cancelled. Stock was unchanged because the seller had not accepted it.", order });
    } catch (error) {
        console.error("Customer order cancellation error:", error);
        return res.status(500).json({ message: "Unable to cancel this order right now." });
    }
});


// =========================================
// GET ORDERS FOR A SPECIFIC FARMER
// =========================================

app.get("/api/farmer-orders/:farmerId", async (req, res) => {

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

        });

        if (!farmer) {

            return res.status(404).json({
                message: "Farmer not found."
            });

        }

        const orders = await Order.find({

            "items.farmerId": farmer._id

        }).sort({ createdAt: -1 });

        const farmerOrders = orders.map(order => {
            const distinctFarmerCount = new Set(order.items.map(item => String(item.farmerId))).size;
            const legacyItemStatus = order.status === "Cancelled"
                ? "Cancelled"
                : (distinctFarmerCount > 1 && order.status !== "Pending" ? "Pending" : order.status || "Pending");
            const farmerItems = order.items.filter(item =>
                String(item.farmerId) === String(farmer._id)
            );
            const items = farmerItems.map(item => ({
                ...item.toObject(),
                status: item.status || legacyItemStatus
            }));
            const statuses = [...new Set(items.map(item => item.status))];

            return {
                _id: order._id,
                customerName: order.customerName,
                phone: order.phone,
                address: order.address,
                status: statuses.length === 1 ? statuses[0] : "In Progress",
                totalAmount: farmerItems.reduce(
                    (total, item) => total + item.price * item.quantity,
                    0
                ),
                items,
                createdAt: order.createdAt
            };
        });

        res.json(farmerOrders);

    } catch (error) {

        console.error("Farmer orders error:", error);

        res.status(500).json({
            message: "Unable to fetch farmer orders."
        });

    }

});


// =========================================
// UPDATE ORDER STATUS
// =========================================

app.patch("/api/farmer-orders/:orderId/status", async (req, res) => {

    try {

        const { orderId } = req.params;

        const { farmerId, status } = req.body;

        const allowedStatuses = [
            "Pending",
            "Confirmed",
            "Accepted",
            "Packed",
            "Out for Delivery",
            "Delivered",
            "Cancelled"
        ];

        if (
            !mongoose.isValidObjectId(orderId) ||
            !mongoose.isValidObjectId(farmerId)
        ) {

            return res.status(400).json({
                message: "Invalid order or farmer ID."
            });

        }

        if (!allowedStatuses.includes(status)) {

            return res.status(400).json({
                message: "Invalid order status."
            });

        }

        const farmer = await User.findOne({

            _id: farmerId,
            role: "farmer"

        });

        if (!farmer) {

            return res.status(403).json({
                message: "Invalid farmer account."
            });

        }

        const order = await Order.findOne({

            _id: orderId,
            "items.farmerId": farmer._id

        });

        if (!order) {

            return res.status(404).json({
                message: "Order not found for this farmer."
            });

        }

        const statusRank = {
            Pending: 0,
            Confirmed: 1,
            Accepted: 1,
            Packed: 2,
            "Out for Delivery": 3,
            Delivered: 4,
            Cancelled: 5
        };
        const nextRank = statusRank[status];
        const farmerItems = order.items.filter(item =>
            String(item.farmerId) === String(farmer._id)
        );
        const distinctFarmerCount = new Set(order.items.map(item => String(item.farmerId))).size;
        const legacyItemStatus = order.status === "Cancelled"
            ? "Cancelled"
            : (distinctFarmerCount > 1 && order.status !== "Pending" ? "Pending" : order.status || "Pending");
        const currentStatuses = farmerItems.map(item => item.status || legacyItemStatus);

        // Only deduct inventory when a farmer accepts a new, still-pending
        // order line. Legacy lines have no marker because their stock was
        // deducted at checkout by the previous behavior.
        const isAcceptance = status === "Accepted" || status === "Confirmed";
        const stockDeductions = isAcceptance
            ? farmerItems
                .map((item, farmerItemIndex) => ({ item, farmerItemIndex }))
                .filter(({ item, farmerItemIndex }) =>
                    currentStatuses[farmerItemIndex] === "Pending" && item.stockDeducted === false
                )
            : [];
        const deductedProducts = [];

        for (const { item } of stockDeductions) {
            const result = await Product.updateOne(
                {
                    _id: item.productId,
                    farmer: farmer._id,
                    quantity: { $gte: item.quantity }
                },
                { $inc: { quantity: -item.quantity } }
            );

            if (result.modifiedCount !== 1) {
                await Promise.all(deductedProducts.map(deducted =>
                    Product.updateOne(
                        { _id: deducted.productId },
                        { $inc: { quantity: deducted.quantity } }
                    )
                ));
                return res.status(409).json({
                    message: `Not enough stock remains for ${item.productName}. The order is still pending; update the available quantity before accepting it.`
                });
            }

            deductedProducts.push({ productId: item.productId, quantity: item.quantity });
        }

        if (
            order.status === "Cancelled" ||
            currentStatuses.includes("Cancelled") ||
            (status !== "Cancelled" && currentStatuses.some(current => nextRank < (statusRank[current] ?? 0)))
        ) {
            await Promise.all(deductedProducts.map(item =>
                Product.updateOne(
                    { _id: item.productId },
                    { $inc: { quantity: item.quantity } }
                )
            ));
            return res.status(409).json({
                message: order.status === "Cancelled" || currentStatuses.includes("Cancelled")
                    ? "This order has already been cancelled."
                    : "Order status cannot move backwards."
            });
        }

        const itemStatusUpdates = {};
        order.items.forEach((item, index) => {
            itemStatusUpdates[`items.${index}.status`] = item.status || legacyItemStatus;
            if (String(item.farmerId) === String(farmer._id)) {
                itemStatusUpdates[`items.${index}.status`] = status;
            }
        });

        const updatedOrder = await Order.findOneAndUpdate(
            {
                _id: order._id,
                "items.farmerId": farmer._id,
                status: { $ne: "Cancelled" },
                updatedAt: order.updatedAt
            },
            { $set: itemStatusUpdates },
            { new: true, runValidators: true }
        );

        if (!updatedOrder) {
            await Promise.all(deductedProducts.map(item =>
                Product.updateOne(
                    { _id: item.productId },
                    { $inc: { quantity: item.quantity } }
                )
            ));
            return res.status(409).json({ message: "The order changed while you were updating it. Refresh and try again." });
        }

        if (stockDeductions.length) {
            const stockMarkerUpdates = {};
            order.items.forEach((item, index) => {
                if (
                    String(item.farmerId) === String(farmer._id) &&
                    stockDeductions.some(({ item: deductedItem }) => String(deductedItem._id) === String(item._id))
                ) {
                    stockMarkerUpdates[`items.${index}.stockDeducted`] = true;
                }
            });
            await Order.updateOne({ _id: order._id }, { $set: stockMarkerUpdates });
        }

        const responseOrder = stockDeductions.length
            ? await Order.findById(order._id)
            : updatedOrder;

        res.json({

            message: "Order status updated successfully!",
            order: responseOrder

        });

    } catch (error) {

        console.error("Status update error:", error);

        res.status(500).json({
            message: "Unable to update order status."
        });

    }

});


// =========================================
// MULTER ERROR HANDLER
// =========================================

app.use((error, req, res, next) => {

    if (error instanceof multer.MulterError) {

        if (error.code === "LIMIT_FILE_SIZE") {

            return res.status(400).json({
                message: "Image size must not exceed 2 MB."
            });

        }

        return res.status(400).json({
            message: error.message
        });

    }

    if (error) {

        return res.status(400).json({
            message: error.message
        });

    }

    next();

});


// =========================================
// TEST ROUTE
// =========================================

app.get("/", (req, res) => {

    res.send("Welcome to the FarmHub Backend! 🌱");

});



// =========================================
// CONTACT FORM MESSAGES
// =========================================

app.post("/api/contact", async (req, res) => {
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


// =========================================
// NEWSLETTER SUBSCRIPTION API
// =========================================

app.post("/api/newsletter/subscribe", async (req, res) => {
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

        // Validate email
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        // Check whether email already exists
        const existingSubscription =
            await Subscription.findOne({ email });

        if (existingSubscription) {
            return res.status(409).json({
                success: false,
                message: "This email is already subscribed!"
            });
        }

        // Store email in MongoDB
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



// -----------------------------------------
// REMOVE PROFILE PHOTO
// -----------------------------------------

app.delete("/api/profile/:userId/photo", async (req, res) => {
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

// =========================================
// CONNECT TO MONGODB
// =========================================

mongoose
    .connect(process.env.MONGODB_URI)

    .then(() => {

        console.log("✅ Connected to MongoDB Atlas successfully!");

    })

    .catch((error) => {

        console.error(
            "❌ MongoDB connection failed:",
            error.message
        );

    });


// =========================================
// START SERVER
// =========================================

app.listen(PORT, () => {

    console.log(
        `🌱 FarmHub backend running at http://localhost:${PORT}`
    );

});
