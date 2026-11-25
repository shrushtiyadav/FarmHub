const productsGrid = document.getElementById("productsGrid");
const farmerName = document.getElementById("farmerName");
const farmerDetails = document.getElementById("farmerDetails");
const PRODUCT_IMAGE_BASE_URL = "http://localhost:5001";
const visibleFarmerProductCards = new Map();
let visibleFarmerId = null;

async function loadFarmerProducts() {
    const params = new URLSearchParams(window.location.search);
    const farmerId = params.get("farmerId");
    visibleFarmerId = farmerId;

    if (!farmerId) {
        farmerName.textContent = "Farmer not selected";
        farmerDetails.textContent = "Please select a farmer.";
        productsGrid.innerHTML = "";
        visibleFarmerProductCards.clear();
        return;
    }

    try {
        const response = await fetch(
            `http://localhost:5001/api/farmers/${encodeURIComponent(farmerId)}/products`,
            { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Unable to fetch products.");
        }

        farmerName.textContent = `🌾 ${result.farmer.name}'s Products`;

        farmerDetails.textContent =
            `📍 ${result.farmer.location || "Location not provided"} · ` +
            `${result.farmer.categories || "Farm products"}`;

        productsGrid.innerHTML = "";

        if (!result.products || result.products.length === 0) {
            productsGrid.innerHTML =
                '<p class="empty-message">This farmer has not added any products yet.</p>';
            return;
        }

        result.products.forEach((product) => {

            const card = document.createElement("article");
            card.className = "product-card";

            const photo = document.createElement("img");
            photo.className = "product-photo";
            photo.alt = `${product.name} product photo`;
            if (product.image) {
                photo.src = `${PRODUCT_IMAGE_BASE_URL}${product.image}`;
            } else {
                photo.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 400'%3E%3Crect width='640' height='400' fill='%23edf7ef'/%3E%3Ctext x='50%25' y='53%25' dominant-baseline='middle' text-anchor='middle' font-size='100'%3E%F0%9F%8C%BF%3C/text%3E%3C/svg%3E";
                photo.alt = "Farm fresh product placeholder";
            }
            photo.onerror = () => { photo.style.display = "none"; };

            const name = document.createElement("h3");
            name.textContent = product.name;

            const category = document.createElement("p");
            category.textContent = `Category: ${product.category}`;

            const price = document.createElement("p");
            price.className = "product-price";
            price.textContent = `Price: ₹${product.price}`;

            const quantity = document.createElement("p");
            quantity.textContent = Number(product.quantity) > 0
                ? `Remaining: ${product.quantity} ${product.unit}`
                : "Out of stock";

            const unit = document.createElement("p");
            unit.textContent = `Unit: ${product.unit}`;

            // Customer quantity input
            const quantityInput = document.createElement("input");
            quantityInput.type = "number";
            quantityInput.min = "1";
            quantityInput.max = product.quantity;
            quantityInput.value = "1";
            quantityInput.style.width = "80px";
            quantityInput.style.padding = "10px";
            quantityInput.style.margin = "10px";

            // Add to Cart button
            const addButton = document.createElement("button");
            addButton.textContent = "🛒 Add to Cart";
            addButton.type = "button";
            addButton.className = "add-farmer-product";
            addButton.disabled = Number(product.quantity) <= 0;

            addButton.style.background = "#2c7a4b";
            addButton.style.color = "white";
            addButton.style.padding = "12px 20px";
            addButton.style.border = "none";
            addButton.style.borderRadius = "25px";
            addButton.style.cursor = "pointer";

            addButton.addEventListener("click", () => {

                const selectedQuantity = Number(quantityInput.value);

                if (
                    !Number.isInteger(selectedQuantity) ||
                    selectedQuantity < 1 ||
                    selectedQuantity > product.quantity
                ) {
                    alert("Please enter a valid quantity within available stock.");
                    return;
                }

                let cart = JSON.parse(localStorage.getItem("cart")) || [];

                const productId = product._id || product.id;

                const existingProduct = cart.find(
                    item => String(item.productId) === String(productId)
                );

                if (existingProduct) {

                    if (
                        existingProduct.quantity + selectedQuantity >
                        product.quantity
                    ) {
                        alert("You cannot add more than the available stock.");
                        return;
                    }

                    existingProduct.quantity += selectedQuantity;

                } else {

                    cart.push({
                        productId: productId,
                        farmerId: farmerId,
                        farmerName: result.farmer.name,
                        name: product.name,
                        category: product.category,
                        price: product.price,
                        quantity: selectedQuantity,
                        availableQuantity: product.quantity,
                        unit: product.unit
                    });
                }

                localStorage.setItem("cart", JSON.stringify(cart));
                window.dispatchEvent(new Event("farmhub:cart-updated"));

                alert(`${product.name} added to cart successfully! 🌱`);

                console.log("Updated Cart:", cart);
            });

            card.append(
                photo,
                name,
                category,
                price,
                quantity,
                unit,
                document.createTextNode("Select Quantity: "),
                quantityInput,
                document.createElement("br"),
                addButton
            );

            productsGrid.appendChild(card);
            visibleFarmerProductCards.set(String(product._id || product.id), {
                product, quantity, quantityInput, addButton
            });
        });

    } catch (error) {
        console.error("Error loading products:", error);
        farmerName.textContent = "Unable to load products";
        farmerDetails.textContent = error.message;
        productsGrid.innerHTML = "";
    }
}

async function refreshFarmerProductStock() {
    if (!visibleFarmerId || document.visibilityState !== "visible" || visibleFarmerProductCards.size === 0) return;
    try {
        const response = await fetch(
            `http://localhost:5001/api/farmers/${encodeURIComponent(visibleFarmerId)}/products`,
            { cache: "no-store" }
        );
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.products)) return;

        result.products.forEach(latest => {
            const card = visibleFarmerProductCards.get(String(latest._id || latest.id));
            if (!card) return;
            const available = Number(latest.quantity) || 0;
            card.product.quantity = available;
            card.quantity.textContent = available > 0
                ? `Remaining: ${available} ${latest.unit || ""}`.trim()
                : "Out of stock";
            card.quantityInput.max = String(available);
            card.quantityInput.disabled = available <= 0;
            card.addButton.disabled = available <= 0;
        });
    } catch (error) {
        console.error("Unable to refresh farmer product stock:", error);
    }
}

document.addEventListener("DOMContentLoaded", loadFarmerProducts);
window.addEventListener("pageshow", refreshFarmerProductStock);
document.addEventListener("visibilitychange", refreshFarmerProductStock);
window.setInterval(refreshFarmerProductStock, 10000);
