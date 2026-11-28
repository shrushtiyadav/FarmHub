const TESTIMONIALS_API = "https://farmhub-backend-vui3.onrender.com/api/testimonials";

document.addEventListener("DOMContentLoaded", () => {
    loadCustomerTestimonials();

    const form = document.getElementById("testimonial-form");
    const textarea = document.getElementById("testimonial-comment");
    const charCount = document.getElementById("testimonial-char-count");
    const signedInUser = getSignedInUser();
    const signinMessage = document.getElementById("testimonial-signin");

    if (signedInUser?.role === "customer" && signedInUser.id) {
        form.hidden = false;
    } else {
        signinMessage.hidden = false;
        signinMessage.append("Sign in with a customer account to leave a comment. ");
        const loginLink = document.createElement("a");
        loginLink.href = "login.html";
        loginLink.textContent = "Log in";
        signinMessage.append(loginLink);
    }

    textarea.addEventListener("input", () => {
        charCount.textContent = `${textarea.value.length} / 500`;
    });
    form.addEventListener("submit", submitCustomerTestimonial);
});

function getSignedInUser() {
    try {
        return JSON.parse(localStorage.getItem("loggedInUser") || "null");
    } catch (error) {
        return null;
    }
}

async function loadCustomerTestimonials() {
    const list = document.getElementById("customer-testimonial-list");
    const loadMessage = document.getElementById("testimonial-load-message");
    list.querySelectorAll("[data-customer-testimonial]").forEach(card => card.remove());
    loadMessage.textContent = "";
    try {
        const response = await fetch(TESTIMONIALS_API);
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to load customer comments.");
        if (!Array.isArray(result) || result.length === 0) return;

        const signedInUser = getSignedInUser();
        result.forEach(item => {
            const card = document.createElement("article");
            card.className = "testimonial customer-testimonial-card";
            card.dataset.customerTestimonial = "true";
            const quote = document.createElement("p");
            quote.className = "testimonial-quote";
            quote.textContent = `“${item.comment}”`;
            const author = document.createElement("p");
            author.className = "testimonial-author";
            author.textContent = `— ${item.name}`;
            const authorRow = document.createElement("div");
            authorRow.className = "testimonial-author-row";
            authorRow.append(author);

            if (signedInUser?.role === "customer" && signedInUser.id === item.customerId) {
                card.setAttribute("aria-label", "Double-tap your comment to show the delete option");
                let lastTouchTapAt = 0;
                let lastTouchDoubleTapAt = 0;
                const revealDeleteOption = () => card.classList.toggle("show-delete-option");

                card.addEventListener("touchend", event => {
                    if (event.target.closest(".testimonial-delete")) return;
                    const now = Date.now();
                    if (now - lastTouchTapAt < 350) {
                        revealDeleteOption();
                        lastTouchDoubleTapAt = now;
                        lastTouchTapAt = 0;
                    } else {
                        lastTouchTapAt = now;
                    }
                }, { passive: true });

                card.addEventListener("dblclick", event => {
                    if (event.target.closest(".testimonial-delete")) return;
                    if (Date.now() - lastTouchDoubleTapAt < 500) return;
                    revealDeleteOption();
                });

                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.className = "testimonial-delete";
                deleteButton.textContent = "Delete comment";
                deleteButton.setAttribute("aria-label", "Delete your comment");
                deleteButton.addEventListener("click", () => deleteCustomerTestimonial(item.id, deleteButton));
                authorRow.append(deleteButton);
            }

            card.append(quote, authorRow);
            list.append(card);
        });
    } catch (error) {
        loadMessage.textContent = error.message || "Unable to load customer comments.";
    }
}

async function deleteCustomerTestimonial(testimonialId, button) {
    const user = getSignedInUser();
    const message = document.getElementById("testimonial-message");
    if (!user?.id || user.role !== "customer") {
        message.textContent = "Please sign in with a customer account to delete a comment.";
        return;
    }
    if (!window.confirm("Delete your comment? This cannot be undone.")) return;

    button.disabled = true;
    button.textContent = "Deleting…";
    message.classList.remove("success");
    message.textContent = "";
    try {
        const response = await fetch(`${TESTIMONIALS_API}/${encodeURIComponent(testimonialId)}`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ customerId: user.id })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to delete your comment.");

        message.textContent = result.message || "Your comment was deleted.";
        message.classList.add("success");
        await loadCustomerTestimonials();
    } catch (error) {
        message.textContent = error.message || "Unable to delete your comment.";
        button.disabled = false;
        button.textContent = "Delete comment";
    }
}

async function submitCustomerTestimonial(event) {
    event.preventDefault();
    const user = getSignedInUser();
    const textarea = document.getElementById("testimonial-comment");
    const message = document.getElementById("testimonial-message");
    const button = document.getElementById("testimonial-submit");
    const comment = textarea.value.trim();
    if (!user?.id || user.role !== "customer") {
        message.textContent = "Please sign in with a customer account to post.";
        return;
    }

    button.disabled = true;
    button.textContent = "Posting…";
    message.classList.remove("success");
    message.textContent = "";
    try {
        const response = await fetch(TESTIMONIALS_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ customerId: user.id, comment })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to post your comment.");
        textarea.value = "";
        document.getElementById("testimonial-char-count").textContent = "0 / 500";
        message.textContent = "Thanks! Your comment is now visible to the community.";
        message.classList.add("success");
        await loadCustomerTestimonials();
    } catch (error) {
        message.textContent = error.message || "Unable to post your comment.";
    } finally {
        button.disabled = false;
        button.textContent = "Post comment";
    }
}
