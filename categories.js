document.addEventListener("DOMContentLoaded", function () {
    const categoryCards = [...document.querySelectorAll(".category-card")];
    const cartCount = document.getElementById("cart-count");

    function updateCartCount() {
        if (!cartCount) return;
        try {
            const cart = JSON.parse(localStorage.getItem("cart") || "[]");
            cartCount.textContent = Array.isArray(cart)
                ? cart.reduce((total, item) => total + (Number(item.quantity) || 0), 0)
                : 0;
        } catch (error) {
            cartCount.textContent = "0";
        }
    }

    window.addEventListener("storage", updateCartCount);
    updateCartCount();
});
