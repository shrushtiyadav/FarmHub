require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");
const { configureCloudinary } = require("./config/cloudinary");
const { uploadDirectory, multerErrorHandler } = require("./middleware/upload");

const authRoutes = require("./routes/authRoutes");
const profileRoutes = require("./routes/profileRoutes");
const farmerRoutes = require("./routes/farmerRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const testimonialRoutes = require("./routes/testimonialRoutes");
const contactRoutes = require("./routes/contactRoutes");
const newsletterRoutes = require("./routes/newsletterRoutes");

const app = express();
const PORT = process.env.PORT || 5001;

configureCloudinary();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(uploadDirectory));

// API Routes
app.use("/api/testimonials", testimonialRoutes);
app.use("/api/farmers", farmerRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api", productRoutes);
app.use("/api", orderRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/newsletter", newsletterRoutes);

// Multer error handler
app.use(multerErrorHandler);

// Health / root route
app.get("/", (req, res) => {
    res.send("Welcome to the FarmHub Backend! 🌱");
});

// Connect to MongoDB and start server
connectDB();

app.listen(PORT, () => {
    console.log(`🌱 FarmHub backend running at http://localhost:${PORT}`);
});
