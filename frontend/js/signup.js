const form = document.getElementById("signupForm");
const msg = document.getElementById("message");
const roleSelect = document.getElementById("role");
const farmerFields = document.getElementById("farmerFields");
const locationInput = document.getElementById("location");
const categoriesInput = document.getElementById("categories");
const signupButton = document.getElementById("signupButton");
const passwordInput = document.getElementById("password");
const toggleSignupPassword = document.getElementById("toggleSignupPassword");

toggleSignupPassword.addEventListener("click", () => {
    const showPassword = passwordInput.type === "password";
    passwordInput.type = showPassword ? "text" : "password";
    toggleSignupPassword.classList.toggle("is-visible", showPassword);
    toggleSignupPassword.setAttribute("aria-pressed", String(showPassword));
    toggleSignupPassword.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
    toggleSignupPassword.title = showPassword ? "Hide password" : "Show password";
    passwordInput.focus();
});

// Show farmer-specific fields only when Farmer/Seller is selected
function updateRoleFields() {
    const isFarmer = roleSelect.value === "farmer";

    farmerFields.hidden = !isFarmer;
    locationInput.required = isFarmer;
    categoriesInput.required = isFarmer;
}

roleSelect.addEventListener("change", updateRoleFields);
updateRoleFields();

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    msg.textContent = "";

    const role = roleSelect.value;

    const userData = {
        name: document.getElementById("name").value.trim(),
        username: document.getElementById("username").value.trim(),
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value,
        role
    };

    if (role === "farmer") {
        userData.location = locationInput.value.trim();
        userData.categories = categoriesInput.value;
    }

    signupButton.disabled = true;
    signupButton.textContent = "Creating account...";

    try {
        const response = await fetch("https://farmhub-backend-vui3.onrender.com/api/auth/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(userData)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Registration failed.");
        }

        if (!result.user || !result.user.id || !result.user.role) {
            throw new Error("Account was created, but sign-in details were missing. Please log in.");
        }

        // Registration returns the new user's public account details, so sign
        // them in immediately and let the home page render the correct navbar.
        localStorage.setItem("loggedInUser", JSON.stringify(result.user));
        msg.style.color = "green";
        msg.textContent = "Account created successfully! Opening FarmHub...";
        window.location.replace("index.html");

    } catch (error) {
        console.error("Signup error:", error);

        msg.style.color = "red";
        msg.textContent =
            error.message === "Failed to fetch"
                ? "Cannot connect to FarmHub. Make sure the backend is running."
                : error.message;

    } finally {
        signupButton.disabled = false;
        signupButton.textContent = "Create Account";
    }
});
