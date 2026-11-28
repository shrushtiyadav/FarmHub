const FARMER_PRODUCTS_API_BASE_URL = "https://farmhub-backend-vui3.onrender.com";

document.addEventListener("DOMContentLoaded", loadMyProducts);
let signedInFarmer = null;
let currentProducts = [];

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("cancel-edit").addEventListener("click", () => document.getElementById("product-edit-dialog").close());
    document.getElementById("product-edit-form").addEventListener("submit", saveProductEdits);
    document.querySelector('#product-edit-form [name="productImage"]').addEventListener("change", previewSelectedPhoto);
});

window.setInterval(() => {
    const editDialog = document.getElementById("product-edit-dialog");
    if (document.visibilityState === "visible" && !editDialog?.open) loadMyProducts();
}, 15000);

async function loadMyProducts() {
    const state = document.getElementById("products-state");
    const summary = document.getElementById("products-summary");
    const grid = document.getElementById("products-grid");
    let user;

    try {
        user = JSON.parse(localStorage.getItem("loggedInUser") || "null");
    } catch (error) {
        user = null;
    }

    if (!user?.id || user.role !== "farmer") {
        state.replaceChildren();
        const heading = document.createElement("h2");
        heading.textContent = "Farmer account required";
        const message = document.createElement("p");
        message.textContent = "Sign in with your farmer account to view your uploaded products.";
        const login = document.createElement("a");
        login.href = "login.html";
        login.className = "back-link";
        login.textContent = "Go to login";
        state.append(heading, message, login);
        return;
    }
    signedInFarmer = user;

    try {
        const response = await fetch(
            `${FARMER_PRODUCTS_API_BASE_URL}/api/farmers/${encodeURIComponent(user.id)}/products`,
            { cache: "no-store" }
        );
        const result = await readApiResponse(response, "Unable to load your products.");
        if (!response.ok) throw new Error(result.message || "Unable to load your products.");

        const products = Array.isArray(result.products) ? result.products : [];
        currentProducts = products;
        const inStockCount = products.filter(product => Number(product.quantity) > 0).length;

        summary.replaceChildren(
            makeSummaryCard("Products uploaded", products.length),
            makeSummaryCard("Listings in stock", inStockCount)
        );
        summary.hidden = false;

        if (!products.length) {
            state.replaceChildren();
            const heading = document.createElement("h2");
            heading.textContent = "No products uploaded yet";
            const message = document.createElement("p");
            message.textContent = "Products you add from your farmer account will appear here.";
            state.append(heading, message);
            return;
        }

        grid.replaceChildren(...products.map(renderProductCard));
        grid.hidden = false;
        state.hidden = true;
    } catch (error) {
        state.textContent = error.message || "Unable to load your products. Please try again.";
    }
}

function makeSummaryCard(label, value) {
    const card = document.createElement("article");
    card.className = "summary-card";
    const title = document.createElement("span");
    title.textContent = label;
    const amount = document.createElement("strong");
    amount.textContent = value;
    card.append(title, amount);
    return card;
}

function renderProductCard(product) {
    const card = document.createElement("article");
    card.className = "product-card";

    const photo = document.createElement(product.image ? "img" : "div");
    photo.className = product.image ? "product-photo" : "product-photo product-photo-placeholder";
    if (product.image) {
        photo.src = product.image.startsWith("http")
            ? product.image
            : `${FARMER_PRODUCTS_API_BASE_URL}${product.image}`;
        photo.alt = `${product.name || "Product"} photo`;
        photo.onerror = () => {
            const placeholder = document.createElement("div");
            placeholder.className = "product-photo product-photo-placeholder";
            placeholder.textContent = "🌿";
            placeholder.setAttribute("aria-label", "Product photo unavailable");
            photo.replaceWith(placeholder);
        };
    } else {
        photo.textContent = "🌿";
        photo.setAttribute("aria-label", "Product photo unavailable");
    }

    const details = document.createElement("div");
    details.className = "product-details";
    const name = document.createElement("h2");
    name.textContent = product.name || "Farm product";
    const category = document.createElement("p");
    category.textContent = `Category: ${product.category || "Other"}`;
    const price = document.createElement("p");
    price.className = "product-price";
    price.textContent = `₹${Number(product.price || 0).toFixed(2)} / ${product.unit || "unit"}`;
    const quantity = Number(product.quantity) || 0;
    const stock = document.createElement("span");
    stock.className = `product-stock${quantity <= 0 ? " out-of-stock" : ""}`;
    stock.textContent = quantity > 0 ? `Quantity remaining: ${quantity} ${product.unit || "unit"}` : "Out of stock";
    details.append(name, category, price, stock);
    const actions = document.createElement("div");
    actions.className = "product-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "edit-product-button";
    editButton.textContent = "Edit product";
    editButton.addEventListener("click", () => openProductEditor(product));
    actions.append(editButton);
    card.append(photo, details, actions);
    return card;
}

function openProductEditor(product) {
    const form = document.getElementById("product-edit-form");
    form.elements.productId.value = product._id;
    form.elements.name.value = product.name || "";
    form.elements.category.value = product.category || "";
    form.elements.price.value = product.price ?? "";
    form.elements.quantity.value = product.quantity ?? "";
    form.elements.unit.value = product.unit || "";
    form.elements.productImage.value = "";
    document.getElementById("edit-message").textContent = "";
    const preview = document.getElementById("edit-photo-preview");
    preview.hidden = !product.image;
    if (product.image) preview.src = product.image.startsWith("http") ? product.image : `${FARMER_PRODUCTS_API_BASE_URL}${product.image}`;
    document.getElementById("product-edit-dialog").showModal();
}

function previewSelectedPhoto(event) {
    const file = event.target.files?.[0];
    const preview = document.getElementById("edit-photo-preview");
    if (!file) return;
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
}

async function saveProductEdits(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submitButton = form.querySelector('[type="submit"]');
    const message = document.getElementById("edit-message");
    const productId = form.elements.productId.value;
    const body = new FormData(form);
    body.set("farmerId", signedInFarmer.id);
    submitButton.disabled = true;
    submitButton.textContent = "Saving…";
    message.textContent = "";
    try {
        const response = await fetch(`${FARMER_PRODUCTS_API_BASE_URL}/api/farmer/products/${encodeURIComponent(productId)}`, { method: "PATCH", body });
        const result = await readApiResponse(response, "Unable to save product changes.");
        if (!response.ok) throw new Error(result.message || "Unable to save product changes.");
        document.getElementById("product-edit-dialog").close();
        await loadMyProducts();
    } catch (error) {
        message.textContent = error.message || "Unable to save product changes.";
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Save changes";
    }
}

async function readApiResponse(response, fallbackMessage) {
    const responseText = await response.text();
    let result;
    try {
        result = responseText ? JSON.parse(responseText) : {};
    } catch (error) {
        const looksLikeHtml = /<!doctype html|<html|Cannot PATCH/i.test(responseText);
        if (looksLikeHtml) {
            throw new Error("The backend is still running an older version and does not recognize product editing. Restart the FarmHub backend on port 5001, then try again.");
        }
        throw new Error("The server returned an unreadable response. Please restart the backend and try again.");
    }

    if (!response.ok) throw new Error(result.message || fallbackMessage);
    return result;
}
