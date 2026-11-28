document.addEventListener("DOMContentLoaded", () => {
    loadMyOrders();

    // Automatically refresh order status every 15 seconds
    setInterval(loadMyOrders, 15000);
});

const ORDER_IMAGE_BASE_URL = "https://farmhub-backend-vui3.onrender.com";

async function loadMyOrders() {

    const ordersContainer = document.getElementById("orders-container");
    const loading = document.getElementById("loading");

    const loggedInUser = JSON.parse(
        localStorage.getItem("loggedInUser")
    );

    if (!loggedInUser || !loggedInUser.id) {
        loading.textContent = "Please login to view your orders.";

        setTimeout(() => {
            window.location.href = "login.html";
        }, 1500);

        return;
    }

    if (loggedInUser.role !== "customer") {
        loading.textContent = "Please login with a customer account.";
        return;
    }

    try {

        const response = await fetch(
            `https://farmhub-backend-vui3.onrender.com/api/orders/${encodeURIComponent(loggedInUser.id)}`
        );

        const orders = await response.json();

        if (!response.ok) {
            throw new Error(orders.message || "Unable to fetch orders.");
        }

        // Older orders may not contain a seller/photo snapshot. Resolve those
        // details from the current product listing when it is available.
        const productLookup = new Map();
        if (Array.isArray(orders) && orders.some(order =>
            (order.items || []).some(item => !item.farmerName || !item.productImage)
        )) {
            try {
                const productsResponse = await fetch(ORDER_IMAGE_BASE_URL + "/api/products");
                if (productsResponse.ok) {
                    const products = await productsResponse.json();
                    products.forEach(product => productLookup.set(String(product._id || product.id), product));
                }
            } catch (productLookupError) {
                console.warn("Could not load product details for order history:", productLookupError);
            }
        }

        loading.style.display = "none";
        ordersContainer.innerHTML = "";

        if (!Array.isArray(orders) || orders.length === 0) {
            ordersContainer.innerHTML = `
                <div class="empty-message">
                    <h3>No Orders Found! 🛒</h3>
                    <p>You haven't placed any orders yet.</p>
                    <a href="index.html" class="back-btn">
                        Start Shopping
                    </a>
                </div>
            `;
            return;
        }

        orders.forEach((order) => {

            const normalizeStatus = value => {
                const normalized = String(value || "Pending").trim().toLowerCase();
                return normalized === "confirmed" ? "accepted" : normalized;
            };
            const orderItems = Array.isArray(order.items) ? order.items : [];
            const itemStatusValues = orderItems.map(item => item.status || order.status || "Pending");
            const uniqueItemStatuses = [...new Set(itemStatusValues.map(normalizeStatus))];
            const hasMultipleStatuses = uniqueItemStatuses.length > 1;
            const currentStatus = hasMultipleStatuses
                ? "multiple statuses"
                : (uniqueItemStatuses[0] || normalizeStatus(order.status));

            const orderCard = document.createElement("div");
            orderCard.className = "order-card";

            // Order header
            const orderHeader = document.createElement("div");
            orderHeader.className = "order-header";

            const orderId = document.createElement("p");
            orderId.className = "order-id";
            orderId.textContent = `Order ID: ${order._id}`;

            const orderStatus = document.createElement("span");
            orderStatus.className = "status";
            orderStatus.textContent = hasMultipleStatuses
                ? "Status: Multiple statuses"
                : `Status: ${itemStatusValues[0] || order.status || "Pending"}`;

            // Status badge colors
            const statusColors = {
                "pending": ["#fff3cd", "#856404"],
                "accepted": ["#cce5ff", "#004085"],
                "packed": ["#e2d5f8", "#563d7c"],
                "out for delivery": ["#d1ecf1", "#0c5460"],
                "delivered": ["#d4edda", "#155724"],
                "cancelled": ["#f8d7da", "#721c24"],
                "multiple statuses": ["#e9f0eb", "#42584a"]
            };

            const colors = statusColors[currentStatus] || statusColors.pending;
            orderStatus.style.background = colors[0];
            orderStatus.style.color = colors[1];

            orderHeader.append(orderId, orderStatus);

            const orderActions = document.createElement("div");
            orderActions.className = "order-actions";
            const canCancelOrder = order.canCancel !== false && orderItems.length > 0 && orderItems.every(item =>
                normalizeStatus(item.status || order.status || "Pending") === "pending"
            );
            if (canCancelOrder) {
                const cancelButton = document.createElement("button");
                cancelButton.type = "button";
                cancelButton.className = "cancel-order-btn";
                cancelButton.textContent = "Cancel Order";
                cancelButton.addEventListener("click", async () => {
                    if (!window.confirm("Cancel this order? Its items will be returned to stock.")) return;

                    cancelButton.disabled = true;
                    cancelButton.textContent = "Cancelling…";
                    try {
                        const cancelResponse = await fetch(
                            `https://farmhub-backend-vui3.onrender.com/api/orders/${encodeURIComponent(order._id)}/cancel`,
                            {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ customerId: loggedInUser.id })
                            }
                        );
                        const cancelResponseText = await cancelResponse.text();
                        let cancelResult;
                        try {
                            cancelResult = cancelResponseText ? JSON.parse(cancelResponseText) : {};
                        } catch {
                            // An HTML 404 usually means the backend process is still
                            // running an older copy that does not have this route.
                            if (cancelResponse.status === 404) {
                                throw new Error("The cancel-order API is not available on the running backend. Restart it with: node backend/server.js");
                            }
                            throw new Error(`The backend returned an unexpected response (HTTP ${cancelResponse.status}). Restart the backend and try again.`);
                        }
                        if (!cancelResponse.ok) {
                            throw new Error(cancelResult.message || "Unable to cancel this order.");
                        }
                        await loadMyOrders();
                    } catch (error) {
                        window.alert(error.message);
                        cancelButton.disabled = false;
                        cancelButton.textContent = "Cancel Order";
                    }
                });
                orderActions.appendChild(cancelButton);
            }

            // Order date
            const orderMeta = document.createElement("div");
            orderMeta.className = "order-meta";

            const orderDate = document.createElement("p");
            orderDate.textContent =
                `Order Date: ${new Date(order.createdAt).toLocaleString("en-IN")}`;

            // Delivery address
            const deliveryAddress = document.createElement("p");
            deliveryAddress.textContent =
                `Delivery Address: ${order.address}`;

            // Phone
            const phone = document.createElement("p");
            phone.textContent = `Phone: ${order.phone}`;

            orderMeta.append(orderDate, deliveryAddress, phone);

            // Order tracking
            const trackingHeading = document.createElement("h3");
            trackingHeading.className = "section-heading";
            trackingHeading.textContent = "📦 Track Your Order";

            const trackingContainer = document.createElement("div");
            trackingContainer.className = "tracking-container";

            const trackingSteps = [
                "Pending",
                "Accepted",
                "Packed",
                "Out for Delivery",
                "Delivered"
            ];

            const progressIndex = trackingSteps.findIndex(step =>
                step.toLowerCase() === currentStatus
            );

            if (hasMultipleStatuses) {
                trackingContainer.style.display = "block";
                trackingContainer.textContent = "Each farmer updates their own products. See the status beside each product below.";
            } else if (currentStatus === "cancelled") {
                const cancelled = document.createElement("div");
                cancelled.className = "tracking-cancelled";
                cancelled.innerHTML = "<h3>❌ Order Cancelled</h3><p>Your order has been cancelled.</p>";
                trackingContainer.appendChild(cancelled);
            } else {

                trackingSteps.forEach((step, index) => {

                    const stepElement = document.createElement("div");

                    const completed = progressIndex >= index;

                    stepElement.className = `tracking-step${completed ? " completed" : ""}`;

                    stepElement.textContent =
                        `${completed ? "✅" : "⚪"} ${step}`;

                    trackingContainer.appendChild(stepElement);
                });
            }

            // Products heading
            const productsHeading = document.createElement("h3");
            productsHeading.className = "section-heading";
            productsHeading.textContent = "Ordered Products & Individual Status";

            const productsContainer = document.createElement("div");
            productsContainer.className = "products-container";

            orderItems.forEach((item) => {

                const itemProductId = item.productId && typeof item.productId === "object"
                    ? item.productId._id
                    : item.productId;
                const listedProduct = productLookup.get(String(itemProductId));
                const listedFarmer = listedProduct?.farmer && typeof listedProduct.farmer === "object"
                    ? listedProduct.farmer
                    : {};
                const productImagePath = item.productImage || listedProduct?.image || "";
                const productFarmerName =
                    (item.farmerName && item.farmerName !== "FarmHub Farmer" ? item.farmerName : "") ||
                    listedFarmer.name || listedFarmer.username || item.farmerName || "FarmHub Farmer";

                const product = document.createElement("div");
                product.className = "order-item";

                const productPhoto = document.createElement(productImagePath ? "img" : "div");
                productPhoto.className = "order-product-image";
                if (productImagePath) {
                    productPhoto.src = productImagePath.startsWith("http")
                        ? productImagePath
                        : `${ORDER_IMAGE_BASE_URL}${productImagePath}`;
                    productPhoto.alt = `${item.productName} photo`;
                    productPhoto.onerror = () => {
                        const placeholder = document.createElement("div");
                        placeholder.className = "order-product-image order-product-placeholder";
                        placeholder.textContent = "🌿";
                        productPhoto.replaceWith(placeholder);
                    };
                } else {
                    productPhoto.classList.add("order-product-placeholder");
                    productPhoto.textContent = "🌿";
                    productPhoto.setAttribute("aria-label", "Product photo unavailable");
                }

                const productDetails = document.createElement("div");
                productDetails.className = "order-product-details";

                const productName = document.createElement("span");
                productName.className = "order-product-name";
                productName.textContent = `${item.productName} × ${item.quantity} ${item.unit}`;

                const farmerName = document.createElement("span");
                farmerName.className = "order-product-seller";
                farmerName.textContent = `Sold by ${productFarmerName}`;

                const productStatus = document.createElement("span");
                productStatus.className = "order-product-status";
                const itemStatus = item.status || order.status || "Pending";
                productStatus.textContent = `Status: ${itemStatus}`;
                const itemStatusColors = statusColors[normalizeStatus(itemStatus)] || statusColors.pending;
                productStatus.style.background = itemStatusColors[0];
                productStatus.style.color = itemStatusColors[1];

                productDetails.append(productName, farmerName, productStatus);

                const productPrice = document.createElement("strong");
                productPrice.className = "order-product-price";
                productPrice.textContent = `₹${(
                    Number(item.price) * Number(item.quantity)
                ).toFixed(2)}`;

                product.append(productPhoto, productDetails, productPrice);

                productsContainer.appendChild(product);
            });

            // Total amount
            const total = document.createElement("p");
            total.className = "order-total";

            total.textContent =
                `Total Amount: ₹${Number(order.totalAmount).toFixed(2)}`;

            orderCard.append(
                orderHeader,
                orderActions,
                orderMeta,
                trackingHeading,
                trackingContainer,
                productsHeading,
                productsContainer,
                total
            );

            ordersContainer.appendChild(orderCard);
        });

    } catch (error) {

        console.error("Error loading orders:", error);

        loading.style.display = "block";
        loading.textContent = "Unable to load orders: " + error.message;
    }
}
