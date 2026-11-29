const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/user");
const Product = require("../models/product");
const Order = require("../models/order");

const router = express.Router();

// Place customer order
router.post("/orders", async (req, res) => {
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

// Get customer orders
router.get("/orders/:customerId", async (req, res) => {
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
router.patch("/orders/:orderId/cancel", async (req, res) => {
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

// Get orders for a specific farmer
router.get("/farmer-orders/:farmerId", async (req, res) => {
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

// Update order status
router.patch("/farmer-orders/:orderId/status", async (req, res) => {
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

module.exports = router;
