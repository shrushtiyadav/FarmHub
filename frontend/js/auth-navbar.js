document.addEventListener("DOMContentLoaded", function () {

    function getLoggedInUser() {
        try {
            return JSON.parse(localStorage.getItem("loggedInUser") || "null");
        } catch (error) {
            return null;
        }
    }

    const initialUser = getLoggedInUser();
    const sellerAccount = ["farmer", "seller"].includes(
        String(initialUser?.role || "").trim().toLowerCase()
    );

    if (sellerAccount) {
        document.body.classList.add("farmhub-seller-mode");
        const sellerCartStyles = document.createElement("style");
        sellerCartStyles.textContent = `
            body.farmhub-seller-mode #cart-btn,
            body.farmhub-seller-mode a[href="cart.html"],
            body.farmhub-seller-mode .category-cart-controls,
            body.farmhub-seller-mode .add-to-cart,
            body.farmhub-seller-mode .add-category-product,
            body.farmhub-seller-mode .add-farmer-product { display: none !important; }
        `;
        document.head.appendChild(sellerCartStyles);
    }

    window.showFarmHubLoginDialog = function () {
        let dialog = document.getElementById("farmhub-login-required-dialog");
        if (!dialog) {
            dialog = document.createElement("dialog");
            dialog.id = "farmhub-login-required-dialog";
            dialog.className = "farmhub-login-required-dialog";
            dialog.setAttribute("aria-labelledby", "farmhub-login-required-title");
            dialog.innerHTML = `
                <h2 id="farmhub-login-required-title">Log in to continue</h2>
                <p>Please log in to your FarmHub account before using the cart.</p>
                <div class="farmhub-login-actions">
                    <button type="button" data-close-login-dialog>Cancel</button>
                    <a href="login.html">Log in</a>
                </div>`;
            dialog.querySelector("[data-close-login-dialog]").addEventListener("click", () => dialog.close());
            document.body.appendChild(dialog);
        }
        if (!dialog.open) dialog.showModal();
    };

    document.addEventListener("click", function (event) {
        const cartAction = event.target.closest(
            'a[href="cart.html"], #cart-btn, .add-to-cart, .add-category-product, .add-farmer-product'
        );
        if (!cartAction) return;

        const user = getLoggedInUser();
        if (["farmer", "seller"].includes(String(user?.role || "").trim().toLowerCase())) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            return;
        }
        if (user?.id) return;

        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        window.showFarmHubLoginDialog();
    }, true);

    const navRight = document.querySelector(".nav-right");

    if (!navRight) return;

    const cartCount = document.getElementById("cart-count");
    function updateNavbarCartCount() {
        if (!cartCount) return;

        if (!getLoggedInUser()?.id) {
            cartCount.textContent = "0";
            return;
        }

        let cart = [];
        try {
            cart = JSON.parse(localStorage.getItem("cart") || "[]");
            if (!Array.isArray(cart)) cart = [];
        } catch (error) {
            cart = [];
        }

        cartCount.textContent = cart.reduce(
            (total, item) => total + (Number(item.quantity) || 0),
            0
        );
    }

    updateNavbarCartCount();
    window.addEventListener("storage", updateNavbarCartCount);
    window.addEventListener("farmhub:cart-updated", updateNavbarCartCount);

    // Remove old account links
    const oldLinks = navRight.querySelectorAll(
        'a[href="login.html"], a[href="signup.html"], a[href="my-orders.html"], a[href="my-order.html"]'
    );

    oldLinks.forEach(link => link.remove());

    // Remove old profile container
    const oldProfile = navRight.querySelectorAll(
        ".account-link, .profile-container"
    );

    oldProfile.forEach(item => item.remove());

    // Get logged-in user
    let user = null;

    try {
        user = JSON.parse(
            localStorage.getItem("loggedInUser")
        );
    } catch (error) {
        user = null;
    }

    // ---------------------------------
    // CREATE PROFILE AVATAR
    // ---------------------------------

    function createAvatar(className, size) {

        const avatar = document.createElement("div");

        avatar.className = className;

        avatar.style.width = size + "px";
        avatar.style.height = size + "px";
        avatar.style.borderRadius = "50%";
        avatar.style.overflow = "hidden";
        avatar.style.display = "flex";
        avatar.style.alignItems = "center";
        avatar.style.justifyContent = "center";

        function showInitial() {

            avatar.innerHTML = "";

            avatar.textContent = (
                user.username || user.name || "U"
            ).charAt(0).toUpperCase();

        }

        if (user.profileImage) {

            const image = document.createElement("img");

            const profileImageUrl = /^https?:\/\//i.test(user.profileImage)
                ? user.profileImage
                : `https://farmhub-backend-vui3.onrender.com${user.profileImage.startsWith("/") ? "" : "/"}${user.profileImage}`;
            image.src = `${profileImageUrl}${profileImageUrl.includes("?") ? "&" : "?"}t=${Date.now()}`;

            image.alt = "Profile Photo";

            image.style.width = "100%";
            image.style.height = "100%";
            image.style.objectFit = "cover";
            image.style.borderRadius = "50%";

            image.onerror = showInitial;

            avatar.appendChild(image);

        } else {

            showInitial();

        }

        return avatar;
    }


    // ---------------------------------
    // IF USER IS LOGGED IN
    // ---------------------------------

    if (user && user.id) {

        const profileContainer = document.createElement("div");

        profileContainer.className = "profile-container";


        // Navbar profile button
        const profileButton = document.createElement("button");

        profileButton.className = "profile-icon";
        profileButton.type = "button";

        const navbarAvatar = createAvatar(
            "navbar-avatar",
            40
        );

        profileButton.appendChild(navbarAvatar);


        // Dropdown
        const dropdown = document.createElement("div");

        dropdown.className = "profile-dropdown";


        // Profile header
        const profileHeader = document.createElement("div");

        profileHeader.className = "profile-header";

        const profileAvatar = createAvatar(
            "profile-avatar",
            60
        );

        const userDetails = document.createElement("div");

        const userName = document.createElement("h2");

        // Show the account username so username edits are visible in the nav menu.
        userName.textContent = user.username || user.name || "User";

        const userEmail = document.createElement("p");

        userEmail.textContent = user.email || "";

        userDetails.appendChild(userName);
        userDetails.appendChild(userEmail);

        profileHeader.appendChild(profileAvatar);
        profileHeader.appendChild(userDetails);


        // My FarmHub Account
        const manageAccount = document.createElement("a");

        manageAccount.href = "profile.html";
        manageAccount.className = "manage-account";
        manageAccount.textContent = "My FarmHub Account";


        // Menu
        const menu = document.createElement("div");

        menu.className = "profile-menu";

        function addMenuLink(text, href) {

            const link = document.createElement("a");

            link.href = href;
            link.className = "profile-menu-link";
            link.textContent = text;

            menu.appendChild(link);

        }


        if (user.role === "farmer") {

            addMenuLink(
                "Farmer Dashboard",
                "far-dashboard.html"
            );
        
            addMenuLink(
                "Manage Orders",
                "farmer-orders.html"
            );

            addMenuLink(
                "My Products",
                "farmer-products.html"
            );
        
        } else {
        
            addMenuLink(
                "Customer Dashboard",
                "customer-dashboard.html"
            );
        
            addMenuLink(
                "My Orders",
                "my-order.html"
            );
        
        }

        // Logout
        const logoutButton = document.createElement("button");

        logoutButton.className = "profile-logout";
        logoutButton.textContent = "Logout";

        logoutButton.addEventListener("click", function () {

            localStorage.removeItem("loggedInUser");

            window.location.href = "index.html";

        });


        // Add dropdown elements
        dropdown.appendChild(profileHeader);
        dropdown.appendChild(manageAccount);
        dropdown.appendChild(menu);
        dropdown.appendChild(logoutButton);


        // Add profile to navbar
        profileContainer.appendChild(profileButton);
        profileContainer.appendChild(dropdown);

        navRight.appendChild(profileContainer);


        // Open and close dropdown
        profileButton.addEventListener("click", function (event) {

            event.stopPropagation();

            dropdown.classList.toggle("show-dropdown");

        });

        document.addEventListener("click", function (event) {

            if (!profileContainer.contains(event.target)) {

                dropdown.classList.remove("show-dropdown");

            }

        });


    } else {

        // ---------------------------------
        // IF USER IS NOT LOGGED IN
        // ---------------------------------

        const loginLink = document.createElement("a");

        loginLink.href = "login.html";
        loginLink.className = "account-link";
        loginLink.textContent = "Login";


        const signupLink = document.createElement("a");

        signupLink.href = "signup.html";
        signupLink.className = "account-link";
        signupLink.textContent = "Create Account";


        navRight.appendChild(loginLink);
        navRight.appendChild(signupLink);

    }

});
