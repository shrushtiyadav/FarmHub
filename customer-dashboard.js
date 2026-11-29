document.addEventListener("DOMContentLoaded", function () {

    const API_URL = "https://farmhub-backend-vui3.onrender.com";
    
    const user = JSON.parse(
        localStorage.getItem("loggedInUser")
    );

    if (!user || !user.id) {
        window.location.href = "login.html";
        return;
    }

    if (user.role !== "customer") {
        alert("Please login with a customer account.");
        window.location.href = "login.html";
        return;
    }

    // Display customer name
    document.getElementById("customerName").textContent =
        user.name || user.username || "Customer";

    // Display profile photo
    const avatar = document.getElementById("dashboardAvatar");

    if (user.profileImage) {

        const image = document.createElement("img");

        image.src = /^https?:\/\//i.test(user.profileImage)
            ? user.profileImage
            : `${API_URL}${user.profileImage.startsWith("/") ? "" : "/"}${user.profileImage}`;
        image.alt = "Customer Profile";

        image.onerror = function () {
            avatar.innerHTML = "";
            avatar.textContent = (
                user.name || "U"
            ).charAt(0).toUpperCase();
            avatar.className = "dashboard-avatar";
        };

        avatar.innerHTML = "";
        avatar.appendChild(image);

    } else {

        avatar.textContent = (
            user.name || "U"
        ).charAt(0).toUpperCase();

    }


    // Load customer orders
    async function loadDashboardOrders() {

        const message = document.getElementById("dashboardMessage");
        const recentOrders = document.getElementById("recentOrders");

        try {

            const response = await fetch(
                `${API_URL}/api/orders/${encodeURIComponent(user.id)}`
            );

            const orders = await response.json();

            if (!response.ok) {
                throw new Error(
                    orders.message || "Unable to load orders."
                );
            }

            if (!Array.isArray(orders)) {
                throw new Error("Invalid order data received.");
            }

            // Total orders
            document.getElementById("totalOrders").textContent =
                orders.length;

            // Calculate order statistics
            const itemStatus = (item, order) =>
                String(item.status || order.status || "Pending").trim().toLowerCase();

            const pending = orders.filter(order =>
                (order.items || []).some(item => itemStatus(item, order) === "pending")
            ).length;

            const delivered = orders.filter(order =>
                (order.items || []).length > 0 &&
                order.items.every(item => itemStatus(item, order) === "delivered")
            ).length;

            document.getElementById("pendingOrders").textContent =
                pending;

            document.getElementById("deliveredOrders").textContent =
                delivered;


            // Recent orders
            recentOrders.innerHTML = "";

            if (orders.length === 0) {

                message.textContent =
                    "You haven't placed any orders yet. Start shopping! 🛒";

                return;

            }

            message.textContent = "";

            // Sort by newest order
            const sortedOrders = [...orders].sort(
                (a, b) =>
                    new Date(b.createdAt) - new Date(a.createdAt)
            );

            // Show latest 5 orders
            sortedOrders.slice(0, 5).forEach(order => {

                const orderCard = document.createElement("div");

                orderCard.className = "recent-order";

                const orderDetails = document.createElement("div");

                const orderId = document.createElement("strong");

                orderId.textContent =
                    "Order #" + order._id.slice(-8);

                const orderDate = document.createElement("p");

                orderDate.textContent =
                    new Date(order.createdAt).toLocaleDateString("en-IN");

                const orderAmount = document.createElement("p");

                orderAmount.textContent =
                    "Amount: ₹" +
                    Number(order.totalAmount || 0).toFixed(2);

                orderDetails.append(
                    orderId,
                    orderDate,
                    orderAmount
                );

                const status = document.createElement("span");

                status.className = "order-status";

                status.textContent = order.status || "Pending";

                orderCard.append(
                    orderDetails,
                    status
                );

                recentOrders.appendChild(orderCard);

            });

        } catch (error) {

            console.error("Dashboard error:", error);

            message.textContent =
                "Unable to load dashboard: " + error.message;

        }

    }


    // Initial load
    loadDashboardOrders();

    // Refresh order statistics every 15 seconds
    setInterval(loadDashboardOrders, 15000);

});
