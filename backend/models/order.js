const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
{
customerId: {
type: mongoose.Schema.Types.ObjectId,
ref: "User",
required: true
},

    customerName: {
        type: String,
        required: true,
        trim: true
    },
    phone: {
        type: String,
        required: true
    },
    address: {
        type: String,
        required: true
    },
    items: [
        {
            productId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Product",
                required: true
            },
            farmerId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true
            },
            productName: {
                type: String,
                required: true
            },
            farmerName: {
                type: String,
                default: ""
            },
            productImage: {
                type: String,
                default: ""
            },
            price: {
                type: Number,
                required: true
            },
            quantity: {
                type: Number,
                required: true
            },
            unit: {
                type: String,
                required: true
            },
            status: {
                type: String,
                enum: ["Pending", "Confirmed", "Accepted", "Packed", "Out for Delivery", "Delivered", "Cancelled"]
            },
            // Optional to distinguish new orders (false) from legacy orders
            // that already had stock deducted when they were placed.
            stockDeducted: {
                type: Boolean
            }
        }
    ],
    totalAmount: {
        type: Number,
        required: true
    },
    status: {
        type: String,
        enum: ["Pending", "Confirmed", "Accepted", "Packed", "Out for Delivery", "Delivered", "Cancelled"],
        default: "Pending"
    }
},
{
    timestamps: true
}

);

const Order = mongoose.model("Order", orderSchema);

module.exports = Order;
