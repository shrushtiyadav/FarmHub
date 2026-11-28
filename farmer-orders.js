// FarmHub Farmer Orders

async function loadFarmerOrders() {

    const loading = document.getElementById("loading");
    const ordersContainer = document.getElementById("orders-container");

    const loggedInUser = JSON.parse(
        localStorage.getItem("loggedInUser")
    );

    if (!loading || !ordersContainer) {
        console.error("Orders HTML elements not found!");
        return;
    }

    if (!loggedInUser || !loggedInUser.id ||
        loggedInUser.role !== "farmer") {

        loading.textContent = "Please login using your farmer account.";
        return;
    }

    try {

        loading.style.display = "block";
        loading.textContent = "Loading customer orders...";

        const response = await fetch(
            `https://farmhub-backend-vui3.onrender.com/api/farmer-orders/${encodeURIComponent(loggedInUser.id)}`
        );

        const orders = await response.json();

        if (!response.ok) {
            throw new Error(orders.message || "Unable to fetch orders.");
        }

        ordersContainer.innerHTML = "";

        if (!Array.isArray(orders) || orders.length === 0) {

            loading.innerHTML = `
                <div class="empty-message">
                    <h3>No Orders Yet! 🌱</h3>
                    <p>Customer orders will appear here.</p>
                </div>
            `;

            return;
        }

        loading.style.display = "none";

        orders.forEach(order => {

            const card = document.createElement("div");
            card.className = "order-card";

            const header = document.createElement("div");
            header.className = "order-header";

            const orderId = document.createElement("h3");
            orderId.className = "order-id";
            orderId.textContent = "Order ID: " + order._id;

            const status = document.createElement("span");
            status.className = "status";
            status.textContent = "Status: " + order.status;

            header.append(orderId, status);

            const customer = document.createElement("p");
            customer.textContent = "Customer: " + order.customerName;

            const phone = document.createElement("p");
            phone.textContent = "Phone: " + order.phone;

            const address = document.createElement("p");
            address.textContent = "Delivery Address: " + order.address;

            const date = document.createElement("p");
            date.textContent =
                "Order Date: " +
                new Date(order.createdAt).toLocaleString("en-IN");

            const heading = document.createElement("h3");
            heading.textContent = "Ordered Products";
            heading.style.marginTop = "18px";

            const itemsContainer = document.createElement("div");

            order.items.forEach(item => {

                const product = document.createElement("div");
                product.className = "order-item";

                product.textContent =
                    `${item.productName} × ${item.quantity} ${item.unit} — ₹${(item.price * item.quantity).toFixed(2)}`;

                itemsContainer.appendChild(product);
            });

            const total = document.createElement("p");
            total.className = "order-total";

            total.textContent =
                "Your Products Total: ₹" +
                Number(order.totalAmount).toFixed(2);

            const select = document.createElement("select");
            select.className = "status-select";

            const selectedStatus = order.status === "Confirmed" ? "Accepted" : order.status;
            ["Pending", "Accepted", "Packed", "Out for Delivery", "Delivered", "Cancelled"].forEach(value => {

                const option = document.createElement("option");
                option.value = value;
                option.textContent = value;

                if (value === selectedStatus) {
                    option.selected = true;
                }

                select.appendChild(option);
            });

            const button = document.createElement("button");
            button.className = "update-btn";
            button.textContent = "Update Status";

            button.addEventListener("click", async () => {

                try {

                    button.disabled = true;
                    button.textContent = "Updating...";

                    const updateResponse = await fetch(
                        `https://farmhub-backend-vui3.onrender.com/api/farmer-orders/${encodeURIComponent(order._id)}/status`,
                        {
                            method: "PATCH",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                farmerId: loggedInUser.id,
                                status: select.value
                            })
                        }
                    );

                    const result = await updateResponse.json();

                    if (!updateResponse.ok) {
                        throw new Error(
                            result.message || "Status update failed."
                        );
                    }

                    alert("Order status updated successfully! 🌱");

                    await loadFarmerOrders();

                } catch (error) {

                    alert(error.message);
                    button.disabled = false;
                    button.textContent = "Update Status";
                }
            });

            card.append(
                header,
                customer,
                phone,
                address,
                date,
                heading,
                itemsContainer,
                total,
                select,
                button
            );

            ordersContainer.appendChild(card);

        });

        console.log("Farmer orders displayed:", orders.length);

    } catch (error) {

        console.error("Farmer Orders Error:", error);

        loading.style.display = "block";
        loading.textContent = error.message;
    }
}

// Make function globally accessible
window.loadFarmerOrders = loadFarmerOrders;

// Load orders when page opens
document.addEventListener("DOMContentLoaded", loadFarmerOrders);
