const cloudinary = require("cloudinary").v2;
const { Readable } = require("stream");

function configureCloudinary() {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });
}

function hasCloudinaryConfig() {
    return Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    );
}

function uploadImageToCloudinary(file, folder) {
    if (!file?.buffer) {
        return Promise.reject(new Error("Please select an image to upload."));
    }

    if (!hasCloudinaryConfig()) {
        return Promise.reject(
            new Error("Cloudinary is not configured. Add its credentials to the backend environment variables.")
        );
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
    if (!publicId || !hasCloudinaryConfig()) return;
    try {
        await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
    } catch (error) {
        console.error("Cloudinary image cleanup error:", error.message);
    }
}

module.exports = {
    configureCloudinary,
    uploadImageToCloudinary,
    deleteCloudinaryImage
};
