const checkoutForm = document.getElementById("checkout-form");
const checkoutItems = document.getElementById("checkout-items");
const checkoutTotal = document.getElementById("checkout-total");
const message = document.getElementById("message");
const placeOrderBtn = document.getElementById("place-order-btn");

// Get logged-in customer
const loggedInUser = JSON.parse(
    localStorage.getItem("loggedInUser")
);

// Get cart
let cart = JSON.parse(localStorage.getItem("cart")) || [];

// Check customer login
if (!loggedInUser || !loggedInUser.id) {
    alert("Please login before checkout.");
    window.location.href = "login.html";
}

// Only customers can place orders
if (loggedInUser && loggedInUser.role !== "customer") {
    alert("Please login with a customer account to place an order.");
    window.location.href = "login.html";
}

// Check cart
if (cart.length === 0) {
    alert("Your cart is empty!");
    window.location.href = "cart.html";
}

// Display order summary
function displayCheckoutSummary() {

    checkoutItems.innerHTML = "";

    let total = 0;

    cart.forEach((item) => {

        const subtotal = Number(item.price) * Number(item.quantity);

        total += subtotal;

        const div = document.createElement("div");
        div.className = "order-item";

        const productName = document.createElement("span");
        productName.textContent =
            `${item.name} × ${item.quantity} ${item.unit}`;

        const productPrice = document.createElement("strong");
        productPrice.textContent =
            `₹${subtotal.toFixed(2)}`;

        div.append(productName, productPrice);

        checkoutItems.appendChild(div);
    });

    checkoutTotal.textContent = total.toFixed(2);
}

// Fill customer name automatically
if (loggedInUser) {
    document.getElementById("customerName").value =
        loggedInUser.name || "";
}

// Place order
checkoutForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const customerName =
        document.getElementById("customerName").value.trim();

    const phone =
        document.getElementById("phone").value.trim();

    const address =
        document.getElementById("address").value.trim();

    if (!loggedInUser || loggedInUser.role !== "customer") {
        alert("Please login with a customer account.");
        return;
    }

    if (cart.length === 0) {
        alert("Your cart is empty!");
        return;
    }

    if (!/^[0-9]{10}$/.test(phone)) {
        message.textContent = "Please enter a valid 10-digit phone number.";
        message.className = "error";
        return;
    }

    const orderData = {
        customerId: loggedInUser.id,
        customerName: customerName,
        phone: phone,
        address: address,

        items: cart.map(item => ({
            productId: item.productId,
            quantity: Number(item.quantity)
        }))
    };

    try {

        placeOrderBtn.disabled = true;
        placeOrderBtn.textContent = "Placing Order...";

        message.textContent = "";

        const response = await fetch(
            "https://farmhub-backend-vui3.onrender.com/api/orders",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(orderData)
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || "Unable to place order."
            );
        }

        // Clear cart after successful order
        localStorage.removeItem("cart");

        message.textContent =
            "🎉 Order placed successfully! Your Order ID: " +
            result.order._id;

        message.className = "success";

        checkoutItems.innerHTML =
            "<h3>Thank you for shopping with FarmHub! 🌱</h3>";

        checkoutTotal.textContent = "0.00";

        checkoutForm.reset();

        placeOrderBtn.textContent = "Order Placed";
        placeOrderBtn.disabled = true;

        // Let the customer see the success confirmation, then open order history.
        window.setTimeout(() => {
            window.location.href = "my-order.html";
        }, 1500);

    } catch (error) {

        console.error("Checkout Error:", error);

        message.textContent = error.message;
        message.className = "error";

        placeOrderBtn.disabled = false;
        placeOrderBtn.textContent = "Place Order";
    }
});

// Load summary
if (cart.length > 0) {
    displayCheckoutSummary();
}
