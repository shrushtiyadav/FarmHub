const API_URL = "https://farmhub-backend-vui3.onrender.com/api/products";
const PRODUCT_IMAGE_BASE_URL = "https://farmhub-backend-vui3.onrender.com";

function productImageUrl(imagePath) {
    if (!imagePath) return "";
    return /^https?:\/\//i.test(imagePath)
        ? imagePath
        : `${PRODUCT_IMAGE_BASE_URL}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
}

async function loadProducts() {
    const productGrid = document.getElementById("product-grid");

    if (!productGrid) return;

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Failed to fetch products");
        }

        const products = await response.json();

        productGrid.innerHTML = "";

        products.forEach(product => {
            const card = document.createElement("div");
            card.className = "product-card";

            if (product.image) {
                const photo = document.createElement("img");
                photo.src = productImageUrl(product.image);
                photo.alt = `${product.name || "Product"} photo`;
                photo.onerror = () => { photo.style.display = "none"; };
                card.appendChild(photo);
            }

            const name = document.createElement("h3");
            name.textContent = product.name || "Farm fresh product";
            const category = document.createElement("p");
            category.textContent = `Category: ${product.category || "Other"}`;
            const price = document.createElement("p");
            price.textContent = `Price: ₹${product.price} / ${product.unit}`;
            const button = document.createElement("button");
            button.className = "add-to-cart";
            button.textContent = "Add to Cart";
            card.append(name, category, price, button);

            button.addEventListener("click", () => {
                addToCart(product);
            });

            productGrid.appendChild(card);
        });

    } catch (error) {
        console.error("Error loading products:", error);
        productGrid.innerHTML =
            "<p>Unable to load products. Please try again.</p>";
    }
}

function addToCart(product) {
    let cart = [];
    try {
        const savedCart = JSON.parse(localStorage.getItem("cart") || "[]");
        cart = Array.isArray(savedCart) ? savedCart : [];
    } catch (error) {
        cart = [];
    }

    const productId = product._id || product.id;
    const existingProduct = cart.find(item =>
        String(item.productId || item._id || item.id) === String(productId)
    );

    if (existingProduct) {
        existingProduct.quantity = (Number(existingProduct.quantity) || 0) + 1;
    } else {
        const farmer = product.farmer && typeof product.farmer === "object"
            ? product.farmer
            : {};
        cart.push({
            productId,
            farmerId: farmer._id || product.farmerId || "",
            farmerName: farmer.name || farmer.username || product.farmerName || "FarmHub Farmer",
            name: product.name,
            category: product.category,
            price: Number(product.price) || 0,
            quantity: 1,
            availableQuantity: Number(product.quantity),
            unit: product.unit || "unit",
            image: product.image || ""
        });
    }

    localStorage.setItem("cart", JSON.stringify(cart));
    window.dispatchEvent(new Event("farmhub:cart-updated"));

    updateCartCount();

    alert(product.name + " added to cart successfully! 🛒");
}

function updateCartCount() {
    let cart = [];
    try {
        const savedCart = JSON.parse(localStorage.getItem("cart") || "[]");
        cart = Array.isArray(savedCart) ? savedCart : [];
    } catch (error) {
        cart = [];
    }

    const countElement = document.getElementById("cart-count");

    if (countElement) {
        countElement.textContent = cart.reduce(
            (total, item) => total + (Number(item.quantity) || 0),
            0
        );
    }
}

document.addEventListener("DOMContentLoaded", () => {
    loadProducts();
    updateCartCount();
});
