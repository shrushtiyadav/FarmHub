document.addEventListener("DOMContentLoaded", () => {

    let loggedInUser = null;
    try {
        loggedInUser = JSON.parse(localStorage.getItem("loggedInUser") || "null");
    } catch (error) {
        loggedInUser = null;
    }

    if (!loggedInUser?.id) {
        const items = document.getElementById("cart-items");
        const summary = document.querySelector(".cart-summary");
        if (items) items.textContent = "Log in to view and use your shopping cart.";
        if (summary) {
            summary.hidden = true;
            summary.style.display = "none";
        }
        window.showFarmHubLoginDialog?.();
        return;
    }

    displayCart();

    document.getElementById("clear-cart").addEventListener("click", () => {

        if (confirm("Are you sure you want to clear your cart?")) {
            localStorage.removeItem("cart");
            displayCart();
        }

    });

    document.getElementById("checkout-btn").addEventListener("click", () => {

        const cart = JSON.parse(localStorage.getItem("cart")) || [];

        if (cart.length === 0) {
            alert("Your cart is empty!");
            return;
        }

        window.location.href = "checkout.html";

    });

});


function displayCart() {

    const cart = JSON.parse(localStorage.getItem("cart")) || [];

    const cartItems = document.getElementById("cart-items");
    const totalItems = document.getElementById("total-items");
    const totalPrice = document.getElementById("total-price");

    cartItems.innerHTML = "";

    let itemCount = 0;
    let priceTotal = 0;

    if (cart.length === 0) {

        cartItems.innerHTML = "<p>Your cart is empty. Start shopping! 🌱</p>";

        totalItems.textContent = 0;
        totalPrice.textContent = "0.00";

        return;
    }

    cart.forEach((product, index) => {

        const item = document.createElement("div");
        item.className = "cart-item";

        const subtotal = Number(product.price) * Number(product.quantity);

        itemCount += Number(product.quantity);
        priceTotal += subtotal;

        const name = document.createElement("h3");
        name.textContent = product.name;

        const farmer = document.createElement("p");
        farmer.textContent = "Seller: " + (product.farmerName || "FarmHub Farmer");

        const price = document.createElement("p");
        price.textContent = `Price: ₹${product.price} / ${product.unit}`;

        const quantity = document.createElement("p");
        quantity.textContent = `Quantity: ${product.quantity} ${product.unit}`;

        const subtotalText = document.createElement("p");
        subtotalText.textContent = `Subtotal: ₹${subtotal.toFixed(2)}`;

        const controls = document.createElement("div");
        controls.className = "quantity-controls";

        const decrease = document.createElement("button");
        decrease.textContent = "-";

        const quantityDisplay = document.createElement("span");
        quantityDisplay.textContent = product.quantity;

        const increase = document.createElement("button");
        increase.textContent = "+";

        decrease.addEventListener("click", () => {

            if (product.quantity > 1) {
                product.quantity--;
                updateCart(cart);
            }

        });

        increase.addEventListener("click", () => {

            if (product.quantity < product.availableQuantity) {
                product.quantity++;
                updateCart(cart);
            } else {
                alert("Maximum available stock reached!");
            }

        });

        controls.append(decrease, quantityDisplay, increase);

        const removeButton = document.createElement("button");
        removeButton.className = "remove-item";
        removeButton.textContent = "Remove";

        removeButton.addEventListener("click", () => {

            cart.splice(index, 1);
            updateCart(cart);

        });

        item.append(
            name,
            farmer,
            price,
            quantity,
            subtotalText,
            controls,
            removeButton
        );

        cartItems.appendChild(item);

    });

    totalItems.textContent = itemCount;
    totalPrice.textContent = priceTotal.toFixed(2);

}


function updateCart(cart) {

    localStorage.setItem("cart", JSON.stringify(cart));

    displayCart();

}
