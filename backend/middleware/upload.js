const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadDirectory = path.join(__dirname, "..", "uploads");

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 2 * 1024 * 1024
    },
    fileFilter: function (req, file, cb) {
        if (allowedImageTypes.includes(file.mimetype)) {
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
        if (allowedImageTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Product photos must be JPG, PNG, or WEBP images."));
        }
    }
});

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

function multerErrorHandler(error, req, res, next) {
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
}

module.exports = {
    uploadDirectory,
    upload,
    productImageUpload,
    deleteLegacyUpload,
    multerErrorHandler
};
