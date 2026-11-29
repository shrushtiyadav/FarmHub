const CATEGORY_PRODUCTS_API = "https://farmhub-backend-vui3.onrender.com/api/products";
const CATEGORY_PRODUCT_IMAGE_BASE_URL = "https://farmhub-backend-vui3.onrender.com";

function categoryProductImageUrl(imagePath) {
    if (!imagePath) return "";
    return /^https?:\/\//i.test(imagePath)
        ? imagePath
        : `${CATEGORY_PRODUCT_IMAGE_BASE_URL}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
}

document.addEventListener("DOMContentLoaded", function () {
    const params = new URLSearchParams(window.location.search);
    const requestedCategory = params.get("category") || "All";
    const title = document.getElementById("results-title");
    const message = document.getElementById("results-message");
    const grid = document.getElementById("category-products");
    const cartCount = document.getElementById("cart-count");
    const productCards = new Map();
    let sellerAccount = false;
    try {
        const currentUser = JSON.parse(localStorage.getItem("loggedInUser") || "null");
        sellerAccount = ["farmer", "seller"].includes(
            String(currentUser?.role || "").trim().toLowerCase()
        );
    } catch (error) {
        sellerAccount = false;
    }

    function showProductCount(count) {
        message.textContent = count === 1 ? "1 product found" : `${count} products found`;
        if (sellerAccount) {
            message.append(" · Seller account? ");
            const manageLink = document.createElement("a");
            manageLink.href = "farmer-products.html";
            manageLink.textContent = "Manage your products";
            message.appendChild(manageLink);
        }
        message.style.color = "#555";
    }

    function normalize(value) {
        return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
    }

    const aliases = {
        "fruits": ["fruit", "fruits"],
        "vegetables": ["vegetable", "vegetables"],
        "grains": ["grain", "grains", "cereals"],
        "dairy": ["dairy"],
        "snacks & beverages": ["snacks & beverages", "snacks", "beverages"],
        "spices": ["spice", "spices"],
        "other": ["other"]
    };

    const categoryName = requestedCategory.toLowerCase() === "all"
        ? "All Products"
        : requestedCategory;
    title.textContent = categoryName;

    function getCart() {
        try {
            const cart = JSON.parse(localStorage.getItem("cart") || "[]");
            return Array.isArray(cart) ? cart : [];
        } catch (error) {
            return [];
        }
    }

    function updateCartCount() {
        if (!cartCount) return;
        cartCount.textContent = getCart().reduce(
            (total, item) => total + (Number(item.quantity) || 0), 0
        );
    }

    function saveCart(cart) {
        localStorage.setItem("cart", JSON.stringify(cart));
        updateCartCount();
        window.dispatchEvent(new Event("farmhub:cart-updated"));
        productCards.forEach(renderCardControls);
    }

    function renderCardControls(entry) {
        const { product, farmer, controls } = entry;
        const productId = String(product._id || product.id);
        const cart = getCart();
        const cartItem = cart.find(item => String(item.productId || item._id || item.id) === productId);
        controls.replaceChildren();

        if (cartItem) {
            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "remove-category-product";
            remove.textContent = "Remove";
            remove.setAttribute("aria-label", `Remove ${product.name} from cart`);
            remove.addEventListener("click", () => {
                saveCart(getCart().filter(item => String(item.productId || item._id || item.id) !== productId));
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
            decrease.addEventListener("click", () => changeCartQuantity(productId, -step));

            const value = document.createElement("span");
            value.textContent = String(currentQuantity);
            value.setAttribute("aria-live", "polite");

            const increase = document.createElement("button");
            increase.type = "button";
            increase.textContent = "+";
            increase.setAttribute("aria-label", `Increase ${product.name} quantity`);
            const available = Number(product.quantity);
            increase.disabled = Number.isFinite(available) && currentQuantity + step > available;
            increase.addEventListener("click", () => changeCartQuantity(productId, step));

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
            renderCardControls(entry);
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
            renderCardControls(entry);
        });
        stepper.append(decrease, value, increase);

        const button = document.createElement("button");
        button.type = "button";
        button.className = "add-category-product";
        button.textContent = "Add to Cart";
        button.disabled = Number.isFinite(available) && available <= 0;
        button.addEventListener("click", () => addToCart(product, entry.selectedQuantity, farmer));
        controls.append(stepper, button);
    }

    function changeCartQuantity(productId, change) {
        const cart = getCart();
        const item = cart.find(entry => String(entry.productId || entry._id || entry.id) === productId);
        if (!item) return;
        const nextQuantity = Math.round((Number(item.quantity) + change) * 1000) / 1000;
        if (nextQuantity <= 0) return;
        const available = Number(item.availableQuantity ?? productCards.get(productId)?.product.quantity);
        if (Number.isFinite(available) && nextQuantity > available) return;
        item.quantity = nextQuantity;
        saveCart(cart);
    }

    function categoryMatches(productCategory) {
        if (categoryName === "All Products") return true;
        const selected = normalize(requestedCategory);
        return (aliases[selected] || [selected]).includes(normalize(productCategory));
    }

    function addToCart(product, selectedQuantity, farmer) {
        const available = Number(product.quantity);
        const quantity = Number(selectedQuantity);
        if (!Number.isFinite(quantity) || quantity <= 0 || (Number.isFinite(available) && quantity > available)) {
            message.textContent = "Enter a quantity within the available stock.";
            message.style.color = "#b42318";
            return;
        }

        const cart = getCart();
        const productId = product._id || product.id;
        const existing = cart.find(item => String(item.productId) === String(productId));
        const previousQuantity = existing ? Number(existing.quantity) || 0 : 0;
        if (Number.isFinite(available) && previousQuantity + quantity > available) {
            message.textContent = "Your cart quantity would exceed available stock.";
            message.style.color = "#b42318";
            return;
        }

        const farmerName = farmer.name || farmer.username || "FarmHub Farmer";
        if (existing) {
            existing.quantity = previousQuantity + quantity;
            existing.availableQuantity = Number.isFinite(available) ? available : existing.availableQuantity;
        } else {
            cart.push({
                productId,
                farmerId: farmer._id || product.farmerId || "",
                farmerName,
                name: product.name,
                category: product.category,
                price: Number(product.price),
                quantity,
                availableQuantity: Number.isFinite(available) ? available : undefined,
                unit: product.unit || "unit"
            });
        }

        saveCart(cart);
        message.textContent = `${product.name} added to your cart.`;
        message.style.color = "#267348";
    }

    function render(products) {
        const filtered = products.filter(product => categoryMatches(product.category));
        showProductCount(filtered.length);
        grid.replaceChildren();
        productCards.clear();

        if (!filtered.length) {
            const empty = document.createElement("p");
            empty.className = "category-empty";
            empty.textContent = `No products are listed in ${categoryName.toLowerCase()} yet.`;
            grid.appendChild(empty);
            return;
        }

        filtered.forEach(product => {
            const card = document.createElement("article");
            card.className = "category-product-card";

            const photo = document.createElement("img");
            photo.className = "category-product-photo";
            photo.alt = `${product.name || "Product"} photo`;
            photo.src = product.image
                ? categoryProductImageUrl(product.image)
                : "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 400'%3E%3Crect width='640' height='400' fill='%23edf7ef'/%3E%3Ctext x='50%25' y='53%25' dominant-baseline='middle' text-anchor='middle' font-size='100'%3E%F0%9F%8C%BF%3C/text%3E%3C/svg%3E";
            photo.onerror = () => { photo.style.display = "none"; };

            const name = document.createElement("h3");
            name.textContent = product.name || "Unnamed product";

            const category = document.createElement("p");
            category.textContent = `Category: ${product.category || "Uncategorized"}`;

            const price = document.createElement("p");
            price.className = "product-price";
            price.textContent = `Price: ₹${Number(product.price || 0).toFixed(2)} / ${product.unit || "unit"}`;

            const quantity = document.createElement("p");
            const available = Number(product.quantity);
            quantity.textContent = available > 0
                ? `Remaining: ${available} ${product.unit || ""}`.trim()
                : "Out of stock";

            const farmer = product.farmer && typeof product.farmer === "object"
                ? product.farmer
                : {};
            const seller = document.createElement("p");
            seller.className = "product-seller";
            const farmerName = farmer.name || farmer.username || "FarmHub Farmer";
            seller.textContent = farmer.location
                ? `Sold by ${farmerName} · ${farmer.location}`
                : `Sold by ${farmerName}`;

            const controls = document.createElement("div");
            controls.className = "category-cart-controls";
            card.append(photo, name, category, price, quantity, seller, controls);
            grid.appendChild(card);
            const entry = { product, quantity, controls, farmer, selectedQuantity: 1 };
            productCards.set(String(product._id || product.id), entry);
            renderCardControls(entry);
        });
    }

    async function refreshAvailableStock() {
        if (document.visibilityState !== "visible" || productCards.size === 0) return;
        try {
            const response = await fetch(CATEGORY_PRODUCTS_API, { cache: "no-store" });
            const products = await response.json();
            if (!response.ok || !Array.isArray(products)) return;

            products.forEach(latest => {
                const card = productCards.get(String(latest._id || latest.id));
                if (!card) return;
                const available = Number(latest.quantity) || 0;
                card.product.quantity = available;
                card.quantity.textContent = available > 0
                    ? `Remaining: ${available} ${latest.unit || ""}`.trim()
                    : "Out of stock";
                renderCardControls(card);
            });
        } catch (error) {
            console.error("Unable to refresh product stock:", error);
        }
    }

    updateCartCount();
    window.addEventListener("storage", () => {
        updateCartCount();
        productCards.forEach(renderCardControls);
    });
    window.addEventListener("farmhub:cart-updated", () => {
        updateCartCount();
        productCards.forEach(renderCardControls);
    });
    fetch(CATEGORY_PRODUCTS_API, { cache: "no-store" })
        .then(async response => {
            const products = await response.json();
            if (!response.ok) throw new Error(products.message || "Unable to load products.");
            return products;
        })
        .then(products => render(Array.isArray(products) ? products : []))
        .catch(error => {
            console.error("Category products error:", error);
            message.textContent = "Unable to load products. Make sure the backend is running and try again.";
            message.style.color = "#b42318";
            grid.replaceChildren();
        });

    window.addEventListener("pageshow", refreshAvailableStock);
    document.addEventListener("visibilitychange", refreshAvailableStock);
    window.setInterval(refreshAvailableStock, 10000);
});
