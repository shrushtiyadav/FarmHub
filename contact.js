document.addEventListener("DOMContentLoaded", function () {
    const form = document.getElementById("contactForm");
    const nameInput = document.getElementById("contactName");
    const emailInput = document.getElementById("contactEmail");
    const textInput = document.getElementById("contactText");
    const submitButton = document.getElementById("contactSubmit");
    const status = document.getElementById("contactMessage");
    const loginDialog = document.getElementById("contactLoginDialog");
    const closeLoginDialog = document.getElementById("closeContactLoginDialog");

    if (!form || !nameInput || !emailInput || !textInput || !submitButton || !status || !loginDialog) return;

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

    function fillAccountDetails(user) {
        nameInput.value = user.name || user.username || "";
        emailInput.value = user.email || "";
        nameInput.readOnly = true;
        emailInput.readOnly = true;
    }

    const initialUser = getLoggedInUser();
    if (initialUser?.id && initialUser.email) fillAccountDetails(initialUser);

    submitButton.addEventListener("click", function (event) {
        requireLogin(event);
    });
    closeLoginDialog?.addEventListener("click", () => loginDialog.close());

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (!requireLogin()) return;
        const user = getLoggedInUser();

        const message = {
            userId: user.id,
            message: textInput.value.trim()
        };

        if (!message.message) {
            status.textContent = "Please enter your message before sending.";
            status.style.color = "#b42318";
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Sending…";
        status.textContent = "Saving your message…";
        status.style.color = "#555";

        try {
            const response = await fetch("https://farmhub-backend-vui3.onrender.com/api/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(message)
            });

            const contentType = response.headers.get("content-type") || "";
            if (!contentType.includes("application/json")) {
                throw new Error(
                    `The backend returned a web page instead of the contact API (HTTP ${response.status}). Restart the backend from the market/backend folder and try again.`
                );
            }

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || "Unable to send your message. Please try again.");
            }

            status.textContent = result.message || "Thank you. Your message has been sent.";
            status.style.color = "#267348";
            form.reset();
            fillAccountDetails(user);
        } catch (error) {
            status.textContent = error.message || "Could not connect to the server. Please try again.";
            status.style.color = "#b42318";
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Send Message";
        }
    });
});
