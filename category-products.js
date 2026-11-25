const CATEGORY_PRODUCTS_API = "http://localhost:5001/api/products";
const CATEGORY_PRODUCT_IMAGE_BASE_URL = "http://localhost:5001";

document.addEventListener("DOMContentLoaded", function () {
    const params = new URLSearchParams(window.location.search);
    const requestedCategory = params.get("category") || "All";
    const title = document.getElementById("results-title");
    const message = document.getElementById("results-message");
    const grid = document.getElementById("category-products");
    const cartCount = document.getElementById("cart-count");
    const productCards = new Map();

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

    function categoryMatches(productCategory) {
        if (categoryName === "All Products") return true;
        const selected = normalize(requestedCategory);
        return (aliases[selected] || [selected]).includes(normalize(productCategory));
    }

    function addToCart(product, quantityInput, farmer) {
        const available = Number(product.quantity);
        const quantity = Number(quantityInput.value);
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

        localStorage.setItem("cart", JSON.stringify(cart));
        updateCartCount();
        message.textContent = `${product.name} added to your cart.`;
        message.style.color = "#267348";
    }

    function render(products) {
        const filtered = products.filter(product => categoryMatches(product.category));
        message.textContent = filtered.length === 1
            ? "1 product found"
            : `${filtered.length} products found`;
        message.style.color = "#555";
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
                ? `${CATEGORY_PRODUCT_IMAGE_BASE_URL}${product.image}`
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
            const input = document.createElement("input");
            input.type = "number";
            input.min = "0.1";
            input.step = "any";
            input.value = "1";
            input.setAttribute("aria-label", `Quantity of ${product.name || "product"}`);
            if (Number.isFinite(available) && available > 0) input.max = String(available);

            const button = document.createElement("button");
            button.type = "button";
            button.className = "add-category-product";
            button.textContent = "Add to Cart";
            button.disabled = Number.isFinite(available) && available <= 0;
            button.addEventListener("click", () => addToCart(product, input, farmer));

            controls.append(input, button);
            card.append(photo, name, category, price, quantity, seller, controls);
            grid.appendChild(card);
            productCards.set(String(product._id || product.id), { product, quantity, input, button });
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
                card.input.max = String(available);
                card.input.disabled = available <= 0;
                card.button.disabled = available <= 0;
            });
        } catch (error) {
            console.error("Unable to refresh product stock:", error);
        }
    }

    updateCartCount();
    window.addEventListener("storage", updateCartCount);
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
