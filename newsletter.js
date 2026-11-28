document.addEventListener("DOMContentLoaded", function () {
    const form = document.getElementById("newsletterForm");
    const emailInput = document.getElementById("newsletterEmail");
    const submitButton = document.getElementById("subscribeBtn");
    const message = document.getElementById("newsletterMessage");
    const loginDialog = document.getElementById("subscribeLoginDialog");
    const closeLoginDialog = document.getElementById("closeSubscribeLoginDialog");

    if (!form || !emailInput || !submitButton || !message || !loginDialog) return;

    function getLoggedInUser() {
        try {
            return JSON.parse(localStorage.getItem("loggedInUser") || "null");
        } catch (error) {
            return null;
        }
    }

    function requireLogin(event) {
        const user = getLoggedInUser();
        if (user?.id && user.email) return true;
        event?.preventDefault();
        if (!loginDialog.open) loginDialog.showModal();
        return false;
    }

    const initialUser = getLoggedInUser();
    if (initialUser?.id && initialUser.email) {
        emailInput.value = initialUser.email;
        emailInput.readOnly = true;
    }

    submitButton.addEventListener("click", function (event) {
        if (!requireLogin(event)) return;
    });
    if (closeLoginDialog) {
        closeLoginDialog.addEventListener("click", () => loginDialog.close());
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (!requireLogin()) return;

        const user = getLoggedInUser();

        const email = user.email.trim();
        if (!email) {
            message.textContent = "Please enter your email address.";
            message.style.color = "#b42318";
            emailInput.focus();
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Subscribing…";
        message.textContent = "Saving your subscription…";
        message.style.color = "#555";

        try {
            const response = await fetch("https://farmhub-backend-vui3.onrender.com/api/newsletter/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, userId: user.id })
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || "Unable to subscribe. Please try again.");
            }

            message.textContent = result.message || "Thank you! You have successfully subscribed.";
            message.style.color = "#267348";
            form.reset();
            emailInput.value = user.email;
            emailInput.readOnly = true;
        } catch (error) {
            message.textContent = error.message || "Could not connect to the server. Please try again.";
            message.style.color = "#b42318";
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Subscribe";
        }
    });
});
