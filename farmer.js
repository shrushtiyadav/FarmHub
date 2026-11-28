const FARMERS_API = "https://farmhub-backend-vui3.onrender.com/api/farmers";

async function loadFarmers() {
    const farmersList = document.getElementById("farmers-list");

    if (!farmersList) {
        console.error("Farmers list element not found!");
        return;
    }

    farmersList.replaceChildren(makeDirectoryMessage("Loading registered farmers…"));

    try {
        console.log("Fetching farmers...");

        const response = await fetch(FARMERS_API);

        if (!response.ok) {
            throw new Error("Failed to fetch farmers");
        }

        const farmers = await response.json();

        console.log("Farmers received:", farmers);

        farmersList.replaceChildren();

        if (!Array.isArray(farmers) || farmers.length === 0) {
            farmersList.append(makeDirectoryMessage("No registered farmers found yet."));
            return;
        }

        farmers.forEach((farmer) => {
            const card = document.createElement("article");
            card.className = "farmer-card";

            const avatar = document.createElement("div");
            avatar.className = "farmer-avatar";
            if (farmer.profileImage) {
                const image = document.createElement("img");
                image.src = farmer.profileImage.startsWith("http")
                    ? farmer.profileImage
                    : `https://farmhub-backend-vui3.onrender.com${farmer.profileImage}`;
                image.alt = `${farmer.name || farmer.username || "Farmer"} profile`;
                image.onerror = () => { avatar.textContent = "👩‍🌾"; };
                avatar.append(image);
            } else {
                avatar.textContent = "👩‍🌾";
            }

            const name = document.createElement("h2");
            name.textContent = farmer.name || farmer.username || "FarmHub Farmer";
            const username = document.createElement("p");
            username.className = "farmer-username";
            username.textContent = farmer.username ? `@${farmer.username}` : "Local grower";

            const location = document.createElement("p");
            location.className = "farmer-location";
            location.textContent = `📍 ${farmer.location || "Location not provided"}`;

            const categoryTitle = document.createElement("p");
            categoryTitle.className = "farmer-category-title";
            categoryTitle.textContent = farmer.categories?.length ? "Products they grow" : "Product categories";
            const categoryList = document.createElement("div");
            categoryList.className = "farmer-categories";
            const categories = Array.isArray(farmer.categories) ? farmer.categories : [];
            if (categories.length) {
                categories.forEach(category => {
                    const tag = document.createElement("span");
                    tag.className = "farmer-category-tag";
                    tag.textContent = category;
                    categoryList.append(tag);
                });
            } else {
                const emptyTag = document.createElement("span");
                emptyTag.className = "farmer-category-tag muted";
                emptyTag.textContent = "No products listed yet";
                categoryList.append(emptyTag);
            }

            const productCount = document.createElement("p");
            productCount.className = "farmer-product-count";
            productCount.textContent = `${farmer.productCount || 0} ${farmer.productCount === 1 ? "product" : "products"} listed`;

            const button = document.createElement("button");
            button.textContent = "View Products";
            button.className = "view-products-button";
            button.type = "button";

            button.addEventListener("click", function () {
                window.location.href =
                    "farmer-product.html?farmerId=" +
                    encodeURIComponent(farmer._id);
            });

            card.append(avatar, name, username, location, categoryTitle, categoryList, productCount, button);
            farmersList.appendChild(card);
        });

        console.log("Farmer cards displayed successfully!");

    } catch (error) {
        console.error("Error loading farmers:", error);

        farmersList.replaceChildren(makeDirectoryMessage(`Unable to load farmers: ${error.message}`));
    }
}

function makeDirectoryMessage(message) {
    const paragraph = document.createElement("p");
    paragraph.className = "directory-message";
    paragraph.textContent = message;
    return paragraph;
}

document.addEventListener("DOMContentLoaded", loadFarmers);
