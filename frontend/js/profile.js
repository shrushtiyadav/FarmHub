document.addEventListener("DOMContentLoaded", function () {

    const API_URL = "https://farmhub-backend-vui3.onrender.com/api/profile";
    const SERVER_URL = "https://farmhub-backend-vui3.onrender.com";

    // Get logged-in user
    let loggedInUser = null;

    try {
        loggedInUser = JSON.parse(
            localStorage.getItem("loggedInUser")
        );
    } catch (error) {
        console.error("Login data error:", error);
    }

    if (!loggedInUser || !loggedInUser.id) {
        alert("Please login to view your profile.");
        window.location.href = "login.html";
        return;
    }

    // HTML elements
    const nameInput = document.getElementById("name");
    const usernameInput = document.getElementById("username");
    const emailInput = document.getElementById("email");
    const roleInput = document.getElementById("role");
    const phoneInput = document.getElementById("phone");
    const addressInput = document.getElementById("address");

    const avatar = document.getElementById("profileAvatar");
    const profileImageInput = document.getElementById("profileImageInput");
    const uploadPhotoBtn = document.getElementById("uploadPhotoBtn");
    const removePhotoBtn = document.getElementById("removePhotoBtn");

    const saveBtn = document.getElementById("saveBtn");

    const profileForm = document.getElementById("profileForm");
    const message = document.getElementById("profileMessage");

    let currentProfileImage = "";

    // ---------------------------------
    // DISPLAY PROFILE PHOTO
    // ---------------------------------

    function showAvatar(photoPath, name) {

        avatar.innerHTML = "";

        if (photoPath) {

            const image = document.createElement("img");

            image.src = /^https?:\/\//i.test(photoPath)
                 ? photoPath
                 : `${SERVER_URL}${photoPath.startsWith("/") ? "" : "/"}${photoPath}`;
            image.alt = "Profile Photo";

            image.style.width = "100%";
            image.style.height = "100%";
            image.style.objectFit = "cover";
            image.style.borderRadius = "50%";

            image.onerror = function () {
                showInitial(name);
            };

            avatar.appendChild(image);

        } else {

            showInitial(name);

        }
    }

    function showInitial(name) {

        avatar.innerHTML = "";

        avatar.textContent = (
            name || "U"
        ).charAt(0).toUpperCase();

    }


    function updatePhotoActions(photoPath) {
        currentProfileImage = photoPath || "";
    }

    async function uploadProfilePhoto(file) {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(file.type)) {
            throw new Error("Please choose a JPG, PNG, or WEBP image.");
        }
        if (file.size > 2 * 1024 * 1024) {
            throw new Error("Image size must be 2 MB or less.");
        }

        const formData = new FormData();
        formData.append("profileImage", file);
        const response = await fetch(
            `${API_URL}/${encodeURIComponent(loggedInUser.id)}/photo`,
            { method: "PUT", body: formData }
        );
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message || "Photo upload failed.");
        }

        const photoPath = result.profileImage || (result.user && result.user.profileImage);
        if (!photoPath) {
            throw new Error("The uploaded photo path was not returned.");
        }

        showAvatar(photoPath, nameInput.value || loggedInUser.name);
        updatePhotoActions(photoPath);
        loggedInUser.profileImage = photoPath;
        localStorage.setItem("loggedInUser", JSON.stringify(loggedInUser));
    }

    uploadPhotoBtn.addEventListener("click", function () {
        profileImageInput.click();
    });

    profileImageInput.addEventListener("change", async function () {
        const file = profileImageInput.files[0];
        if (!file) return;

        uploadPhotoBtn.disabled = true;
        removePhotoBtn.disabled = true;
        uploadPhotoBtn.textContent = "Uploading...";
        message.textContent = "Uploading your photo...";
        message.style.color = "#267348";

        try {
            await uploadProfilePhoto(file);
            message.textContent = "Profile photo updated.";
            message.style.color = "#267348";
        } catch (error) {
            message.textContent = error.message;
            message.style.color = "#b42318";
        } finally {
            uploadPhotoBtn.disabled = false;
            removePhotoBtn.disabled = false;
            uploadPhotoBtn.textContent = "Upload / Change Photo";
            updatePhotoActions(currentProfileImage);
            profileImageInput.value = "";
        }
    });

    removePhotoBtn.addEventListener("click", async function () {
        if (!currentProfileImage) {
            showInitial(nameInput.value || loggedInUser.name);
            message.textContent = "There is no profile photo to remove.";
            message.style.color = "#777";
            return;
        }

        uploadPhotoBtn.disabled = true;
        removePhotoBtn.disabled = true;
        message.textContent = "Removing your photo...";
        message.style.color = "#267348";

        try {
            const response = await fetch(
                `${API_URL}/${encodeURIComponent(loggedInUser.id)}/photo`,
                { method: "DELETE" }
            );
            let result = {};
            try {
                result = await response.json();
            } catch (parseError) {
                // A 404 HTML response usually means the backend has not restarted with this route.
            }
            if (!response.ok) {
                const errorMessage = response.status === 404 && !result.message
                    ? "Photo removal route is unavailable. Restart the backend server, then try again."
                    : (result.message || "Photo removal failed.");
                throw new Error(errorMessage);
            }

            loggedInUser.profileImage = "";
            localStorage.setItem("loggedInUser", JSON.stringify(loggedInUser));
            updatePhotoActions("");
            showInitial(nameInput.value || loggedInUser.name);
            message.textContent = "Profile photo removed.";
            message.style.color = "#267348";
        } catch (error) {
            message.textContent = error.message;
            message.style.color = "#b42318";
        } finally {
            uploadPhotoBtn.disabled = false;
            removePhotoBtn.disabled = false;
            updatePhotoActions(currentProfileImage);
        }
    });

    // ---------------------------------
    // LOAD PROFILE FROM MONGODB
    // ---------------------------------

    async function loadProfile() {

        try {

            message.textContent = "Loading your profile...";
            message.style.color = "#267348";

            const response = await fetch(
                `${API_URL}/${encodeURIComponent(loggedInUser.id)}`
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to load profile.");
            }

            const user = result.user;

            nameInput.value = user.name || "";
            usernameInput.value = user.username || "";
            emailInput.value = user.email || "";
            roleInput.value = user.role || "";
            phoneInput.value = user.phone || "";
            addressInput.value = user.address || "";

            // Display saved profile photo
            showAvatar(
                user.profileImage,
                user.name || user.username
            );
            updatePhotoActions(user.profileImage);

            // Update localStorage
            loggedInUser = {
                ...loggedInUser,
                name: user.name,
                username: user.username,
                email: user.email,
                role: user.role,
                profileImage: user.profileImage || ""
            };

            localStorage.setItem(
                "loggedInUser",
                JSON.stringify(loggedInUser)
            );

            message.textContent = "";

        } catch (error) {

            console.error("Profile loading error:", error);

            message.textContent = error.message;
            message.style.color = "red";

        }

    }


    // ---------------------------------
    // SAVE PROFILE TO MONGODB
    // ---------------------------------

    profileForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const updatedProfile = {
            name: nameInput.value.trim(),
            username: usernameInput.value.trim(),
            email: emailInput.value.trim().toLowerCase(),
            phone: phoneInput.value.trim(),
            address: addressInput.value.trim()
        };

        if (!updatedProfile.name) {

            message.textContent = "Full name is required.";
            message.style.color = "red";

            return;
        }

        if (updatedProfile.username.length < 3 || updatedProfile.username.length > 30) {
            message.textContent = "Username must be between 3 and 30 characters.";
            message.style.color = "red";
            return;
        }

        if (!updatedProfile.email || !emailInput.validity.valid) {
            message.textContent = "Please enter a valid email address.";
            message.style.color = "red";
            return;
        }

        if (
            updatedProfile.phone &&
            !/^[0-9+\-\s()]{7,20}$/.test(updatedProfile.phone)
        ) {

            message.textContent = "Please enter a valid phone number.";
            message.style.color = "red";

            return;
        }

        try {

            saveBtn.disabled = true;
            saveBtn.textContent = "Saving...";

            const response = await fetch(
                `${API_URL}/${encodeURIComponent(loggedInUser.id)}`,
                {
                    method: "PUT",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(updatedProfile)
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Profile update failed.");
            }

            const user = result.user;

            nameInput.value = user.name || "";
            usernameInput.value = user.username || "";
            emailInput.value = user.email || "";
            phoneInput.value = user.phone || "";
            addressInput.value = user.address || "";

            // Keep existing photo
            showAvatar(
                user.profileImage ?? loggedInUser.profileImage,
                user.name
            );
            updatePhotoActions(user.profileImage ?? loggedInUser.profileImage);

            loggedInUser = {
                ...loggedInUser,
                name: user.name,
                username: user.username,
                email: user.email,
                role: user.role,
                profileImage:
                    user.profileImage ?? loggedInUser.profileImage ?? ""
            };

            localStorage.setItem(
                "loggedInUser",
                JSON.stringify(loggedInUser)
            );

            setReadOnly();

            message.textContent =
                "Profile updated successfully! ✓";

            message.style.color = "green";

            window.setTimeout(() => {
                window.location.href = "index.html";
            }, 1200);

        } catch (error) {

            console.error("Profile update error:", error);

            message.textContent = error.message;
            message.style.color = "red";

        } finally {

            saveBtn.disabled = false;
            saveBtn.textContent = "Save Changes";

        }

    });


    // ---------------------------------
    // KEEP ACCOUNT FIELDS EDITABLE
    // ---------------------------------

    function setReadOnly() {
        nameInput.disabled = false;
        phoneInput.disabled = false;
        addressInput.disabled = false;
        usernameInput.disabled = false;
        emailInput.disabled = false;
        roleInput.disabled = true;
        saveBtn.hidden = false;
    }

    // Profile details, including username and email, are editable immediately.
    setReadOnly();

    // Load profile automatically
    loadProfile();

});
