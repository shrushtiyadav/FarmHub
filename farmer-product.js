const productsGrid = document.getElementById("productsGrid");
const farmerName = document.getElementById("farmerName");
const farmerDetails = document.getElementById("farmerDetails");
const PRODUCT_IMAGE_BASE_URL = "https://farmhub-backend-vui3.onrender.com";

function farmerProductImageUrl(imagePath) {
    if (!imagePath) return "";
    return /^https?:\/\//i.test(imagePath)
        ? imagePath
        : `${PRODUCT_IMAGE_BASE_URL}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
}
const visibleFarmerProductCards = new Map();
let visibleFarmerId = null;
let currentUser = null;
try {
    currentUser = JSON.parse(localStorage.getItem("loggedInUser") || "null");
} catch (error) {
    currentUser = null;
}
const sellerAccount = ["farmer", "seller"].includes(
    String(currentUser?.role || "").trim().toLowerCase()
);

function readBuyerCart() {
    try {
        const cart = JSON.parse(localStorage.getItem("cart") || "[]");
        return Array.isArray(cart) ? cart : [];
    } catch (error) {
        return [];
    }
}

function writeBuyerCart(cart) {
    localStorage.setItem("cart", JSON.stringify(cart));
    window.dispatchEvent(new Event("farmhub:cart-updated"));
    visibleFarmerProductCards.forEach(renderFarmerCartControls);
}

function changeBuyerCartQuantity(productId, delta) {
    const cart = readBuyerCart();
    const item = cart.find(entry => String(entry.productId || entry._id || entry.id) === productId);
    if (!item) return;
    const nextQuantity = Math.round((Number(item.quantity) + delta) * 1000) / 1000;
    if (nextQuantity <= 0) return;
    const available = Number(visibleFarmerProductCards.get(productId)?.product.quantity ?? item.availableQuantity);
    if (Number.isFinite(available) && nextQuantity > available) return;
    item.quantity = nextQuantity;
    writeBuyerCart(cart);
}

function renderFarmerCartControls(entry) {
    const { product, controls, farmerId, farmerName } = entry;
    const productId = String(product._id || product.id);
    const cart = readBuyerCart();
    const cartItem = cart.find(item => String(item.productId || item._id || item.id) === productId);
    controls.replaceChildren();

    if (cartItem) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "remove-category-product";
        remove.textContent = "Remove";
        remove.setAttribute("aria-label", `Remove ${product.name} from cart`);
        remove.addEventListener("click", () => {
            writeBuyerCart(readBuyerCart().filter(item => String(item.productId || item._id || item.id) !== productId));
        });

        const stepper = document.createElement("div");
        stepper.className = "category-quantity-stepper";
        stepper.setAttribute("aria-label", `Cart quantity for ${product.name}`);
        const currentQuantity = Number(cartItem.quantity) || 0;
        const step = Number.isInteger(currentQuantity) ? 1 : 0.1;

        const decrease = document.createElement("button");
        decrease.type = "button";
        decrease.textContent = "−";
        decrease.setAttribute("aria-label", `Decrease ${product.name} quantity`);
        decrease.disabled = currentQuantity <= step;
        decrease.addEventListener("click", () => changeBuyerCartQuantity(productId, -step));

        const value = document.createElement("span");
        value.textContent = String(currentQuantity);
        value.setAttribute("aria-live", "polite");

        const increase = document.createElement("button");
        increase.type = "button";
        increase.textContent = "+";
        increase.setAttribute("aria-label", `Increase ${product.name} quantity`);
        const available = Number(product.quantity);
        increase.disabled = Number.isFinite(available) && currentQuantity + step > available;
        increase.addEventListener("click", () => changeBuyerCartQuantity(productId, step));

        stepper.append(decrease, value, increase);
        controls.append(remove, stepper);
        return;
    }

    const available = Number(product.quantity);
    entry.selectedQuantity = Number(entry.selectedQuantity) || 1;

    const stepper = document.createElement("div");
    stepper.className = "category-quantity-stepper";
    stepper.setAttribute("aria-label", `Select quantity for ${product.name}`);
    const decrease = document.createElement("button");
    decrease.type = "button";
    decrease.textContent = "−";
    decrease.setAttribute("aria-label", `Decrease ${product.name} quantity`);
    decrease.disabled = entry.selectedQuantity <= 1;
    decrease.addEventListener("click", () => {
        entry.selectedQuantity = Math.max(1, entry.selectedQuantity - 1);
        renderFarmerCartControls(entry);
    });
    const value = document.createElement("span");
    value.textContent = String(entry.selectedQuantity);
    value.setAttribute("aria-live", "polite");
    const increase = document.createElement("button");
    increase.type = "button";
    increase.textContent = "+";
    increase.setAttribute("aria-label", `Increase ${product.name} quantity`);
    increase.disabled = Number.isFinite(available) && entry.selectedQuantity + 1 > available;
    increase.addEventListener("click", () => {
        entry.selectedQuantity += 1;
        renderFarmerCartControls(entry);
    });
    stepper.append(decrease, value, increase);

    const add = document.createElement("button");
    add.type = "button";
    add.className = "add-farmer-product";
    add.textContent = "Add to Cart";
    add.disabled = !Number.isFinite(available) || available <= 0;
    add.addEventListener("click", () => {
        const selectedQuantity = Number(entry.selectedQuantity);
        if (!Number.isFinite(selectedQuantity) || selectedQuantity <= 0 || selectedQuantity > Number(product.quantity)) {
            alert("Please enter a valid quantity within available stock.");
            return;
        }

        const cart = readBuyerCart();
        const existing = cart.find(item => String(item.productId || item._id || item.id) === productId);
        const currentQuantity = Number(existing?.quantity) || 0;
        if (currentQuantity + selectedQuantity > Number(product.quantity)) {
            alert("You cannot add more than the available stock.");
            return;
        }
        if (existing) {
            existing.quantity = currentQuantity + selectedQuantity;
            existing.availableQuantity = Number(product.quantity);
        } else {
            cart.push({
                productId,
                farmerId,
                farmerName,
                name: product.name,
                category: product.category,
                price: Number(product.price),
                quantity: selectedQuantity,
                availableQuantity: Number(product.quantity),
                unit: product.unit || "unit",
                image: product.image || ""
            });
        }
        writeBuyerCart(cart);
    });

    controls.append(stepper, add);
}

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
            `https://farmhub-backend-vui3.onrender.com/api/farmers/${encodeURIComponent(farmerId)}/products`,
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
                photo.src = farmerProductImageUrl(product.image);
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

            const controls = document.createElement("div");
            controls.className = "category-cart-controls";

            const cardContent = [
                photo,
                name,
                category,
                price,
                quantity,
                unit
            ];

            if (!sellerAccount) {
                cardContent.push(
                    controls
                );
            }

            card.append(...cardContent);

            productsGrid.appendChild(card);
            const entry = {
                product,
                quantity,
                controls,
                farmerId,
                farmerName: result.farmer.name,
                selectedQuantity: 1
            };
            visibleFarmerProductCards.set(String(product._id || product.id), entry);
            if (!sellerAccount) renderFarmerCartControls(entry);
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
            `https://farmhub-backend-vui3.onrender.com/api/farmers/${encodeURIComponent(visibleFarmerId)}/products`,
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
            if (!sellerAccount) renderFarmerCartControls(card);
        });
    } catch (error) {
        console.error("Unable to refresh farmer product stock:", error);
    }
}

document.addEventListener("DOMContentLoaded", loadFarmerProducts);
window.addEventListener("storage", () => visibleFarmerProductCards.forEach(renderFarmerCartControls));
window.addEventListener("farmhub:cart-updated", () => visibleFarmerProductCards.forEach(renderFarmerCartControls));
window.addEventListener("pageshow", refreshFarmerProductStock);
document.addEventListener("visibilitychange", refreshFarmerProductStock);
window.setInterval(refreshFarmerProductStock, 10000);
