# FarmHub 🌱

FarmHub is a web-based agricultural marketplace that connects farmers with customers. Customers can discover farmers and agricultural products, add products to a shopping cart, and place orders. Farmers can register, publish products, manage stock, and update order fulfilment statuses.

This README describes the implementation found in this repository.

## Table of contents

- [Project overview](#project-overview)
- [Main user roles](#main-user-roles)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Repository structure](#repository-structure)
- [How the main workflows work](#how-the-main-workflows-work)
- [Backend API](#backend-api)
- [Run the project locally](#run-the-project-locally)
- [Environment variables](#environment-variables)
- [Data models](#data-models)
- [Important implementation notes](#important-implementation-notes)
- [Possible future improvements](#possible-future-improvements)

## Project overview

FarmHub provides a marketplace experience for agricultural goods. Its static frontend is built with HTML, CSS, and browser JavaScript. A separate Node.js/Express backend exposes REST API endpoints and stores application records in MongoDB through Mongoose.

The frontend currently calls the deployed API at:

`https://farmhub-backend-vui3.onrender.com`

The backend can also be started locally and configured with environment variables.

## Main user roles

### Customer

A customer can:

- Create an account and sign in.
- Browse products and product categories.
- View farmer profiles and their products.
- Add products to a browser-based shopping cart.
- Proceed to checkout and place an order.
- View their orders and profile.
- Post and delete their own testimonials.

### Farmer

A farmer can:

- Register with a farmer account.
- Provide a location and product categories during registration.
- View the farmer dashboard.
- Add products with a name, category, price, unit, stock quantity, and image.
- View and update their products and stock.
- View orders containing their products.
- Update the fulfilment status of their orders.

**Role note:** The user schema defines only `customer` and `farmer` roles. No administrator role or admin dashboard is defined in the inspected backend models and routes.

## Features

- Marketplace home page and product discovery.
- Farmer directory.
- Product categories and category-based browsing.
- Customer and farmer registration/login.
- Customer profile management and profile-photo removal.
- Farmer product creation and stock updates.
- Shopping cart stored in browser `localStorage`.
- Checkout and order creation.
- Customer order history and cancellation endpoint.
- Farmer order list and order-status updates.
- Customer testimonials.
- Contact-message submission.
- Newsletter subscription.
- Product and profile image handling through Cloudinary in the backend.

## Technology stack

| Area | Technologies found in the repository |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| Password hashing | bcryptjs |
| Image uploads | Multer and Cloudinary |
| HTTP middleware | CORS, Express JSON middleware |
| Frontend assets | Google Fonts (Poppins), Font Awesome |
| Legacy/extra configuration | Firebase SDK configuration files are present |

The root `package.json` does not define a frontend build system or application framework. The frontend is a collection of static HTML, CSS, and JavaScript files.

## Architecture

```text
Browser
  |
  | Static HTML, CSS and JavaScript
  | Cart/session-related browser data in localStorage
  |
  | HTTP requests to /api/*
  v
Express REST API (backend/server.js)
  |
  +--> Mongoose models
  |      +--> User
  |      +--> Product
  |      +--> Order
  |      +--> Testimonial
  |      +--> ContactMessage
  |      +--> Subscription
  |
  +--> MongoDB (MONGODB_URI)
  |
  +--> Cloudinary (image storage, when configured)
```

The frontend's JavaScript currently contains the deployed backend URL in several files. For local development, update those API base URLs to `http://localhost:5001` or centralize the API URL in a shared configuration file.

## Repository structure

```text
FarmHub/
├── index.html                  # Marketplace home page
├── farmer.html                 # Farmer directory
├── categories.html             # Product categories
├── category-products.html      # Products for a selected category
├── cart.html                   # Shopping cart
├── checkout.html               # Checkout form
├── login.html                  # Login page
├── signup.html                 # Registration page
├── customer-dashboard.html     # Customer dashboard
├── far-dashboard.html          # Farmer product dashboard
├── farmer-products.html        # Farmer product management
├── farmer-orders.html          # Farmer order management
├── farmer-sales.html           # Farmer sales page
├── my-order.html               # Customer order page
├── profile.html                # User profile
├── about.html                  # About page
├── contact.html                # Contact page
├── legal.html                  # Legal information
├── *.css                       # Page and shared stylesheets
├── *.js                        # Frontend page logic
├── farmer/                     # Farmer images
├── home/                       # Homepage/product imagery
├── libs/
│   ├── firebase.js             # Firebase initialization/configuration
│   ├── database.js             # Firebase database helper
│   └── firebase.json
├── backend/
│   ├── server.js               # Express API and server startup
│   ├── package.json            # Backend dependencies/scripts
│   └── models/
│       ├── user.js
│       ├── product.js
│       ├── order.js
│       ├── Testimonial.js
│       ├── ContactMessage.js
│       └── Subscription.js
└── README.md
```

## How the main workflows work

### 1. Registration and login

1. A user registers as a `customer` or `farmer`.
2. The frontend sends registration data to `POST /api/auth/register`.
3. The backend validates required fields, checks for an existing email/username, hashes the password using bcryptjs, and saves the user in MongoDB.
4. Login uses `POST /api/auth/login`.
5. The backend compares the submitted password with the stored hash and returns the user's basic profile and role.

The frontend stores the returned logged-in user information in browser `localStorage`.

### 2. Product discovery

1. The browser requests products from `GET /api/products`.
2. The backend reads product records from MongoDB.
3. Product information is rendered in the marketplace.
4. A customer can add products to the cart.

### 3. Shopping cart and checkout

The cart is maintained in browser `localStorage`. The checkout page reads the cart, collects customer delivery details, and submits an order through `POST /api/orders`.

The order schema records the customer, delivery/contact details, purchased items, quantities, prices, farmer references, total amount, and order status.

### 4. Farmer product management

A farmer can create a product using `POST /api/products`. Product records include the owning farmer, product name, category, price, unit, available quantity, and image information. The backend includes product image upload handling and Cloudinary integration.

### 5. Order fulfilment

Customers can retrieve their orders through `GET /api/orders/:customerId`. Farmers can retrieve orders associated with their products through `GET /api/farmer-orders/:farmerId` and update order status through the farmer order-status endpoint.

The order status values defined in the order model are:

- `Pending`
- `Confirmed`
- `Accepted`
- `Packed`
- `Out for Delivery`
- `Delivered`
- `Cancelled`

### 6. Testimonials, contact and newsletter

- Customers can create and delete their own testimonials.
- Visitors can submit contact messages.
- Signed-in users can subscribe their account email to the newsletter.

## Backend API

The following routes are declared in `backend/server.js`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Backend health/root response |
| POST | `/api/auth/register` | Register a customer or farmer |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/profile/:userId` | Get a user profile |
| PUT | `/api/profile/:userId` | Update a user profile |
| DELETE | `/api/profile/:userId/photo` | Remove a profile photo |
| GET | `/api/farmers` | List registered farmers |
| GET | `/api/farmers/:farmerId/products` | List products belonging to a farmer |
| POST | `/api/products` | Create a product |
| GET | `/api/products` | List products |
| PATCH | `/api/farmer/products/:productId` | Update a farmer product |
| POST | `/api/orders` | Place an order |
| GET | `/api/orders/:customerId` | List a customer's orders |
| PATCH | `/api/orders/:orderId/cancel` | Cancel an order |
| GET | `/api/farmer-orders/:farmerId` | List orders for a farmer |
| PATCH | `/api/farmer-orders/:orderId/status` | Update farmer order status |
| GET | `/api/testimonials` | List testimonials |
| POST | `/api/testimonials` | Create a customer testimonial |
| DELETE | `/api/testimonials/:testimonialId` | Delete the customer's own testimonial |
| POST | `/api/contact` | Submit a contact message |
| POST | `/api/newsletter/subscribe` | Subscribe a signed-in user's email |

For exact request bodies and response formats, refer to the corresponding route implementation in `backend/server.js` and the frontend fetch calls.

## Run the project locally

### Prerequisites

- Node.js and npm.
- MongoDB connection string (local MongoDB or MongoDB Atlas).
- Cloudinary account only if you want to use the configured image-upload functionality.

### 1. Clone the repository

```bash
git clone https://github.com/shrushtiyadav/FarmHub.git
cd FarmHub
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

### 3. Configure backend environment variables

Create `backend/.env`:

```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/farmhub

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Use your own MongoDB and Cloudinary credentials. Do not commit `.env` or real credentials to Git.

If you use MongoDB Atlas, replace the local MongoDB URI with your Atlas connection string.

### 4. Start the backend

From the `backend` directory:

```bash
npm start
```

The backend is configured to listen on:

`http://localhost:5001`

Check the root endpoint in a browser or terminal:

```bash
curl http://localhost:5001/
```

### 5. Point the frontend to your local backend

The frontend currently references the deployed Render API URL in its JavaScript. Search for it:

```bash
grep -R "farmhub-backend-vui3.onrender.com" -n . \
  --exclude-dir=node_modules --exclude-dir=.git
```

For local development, replace the API base URL in the relevant frontend files with:

`http://localhost:5001`

A better long-term approach is to define one shared API base URL and import/use it across frontend scripts.

### 6. Serve the frontend

Open a second terminal in the repository root (not the `backend` directory):

```bash
npx serve .
```

Open the local URL printed by the command in your browser. Alternatively, use the VS Code Live Server extension and open `index.html`.

The frontend and backend must both be running, and the frontend API base URL must point to the backend you intend to use.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Backend port; defaults to `5001` |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `CLOUDINARY_CLOUD_NAME` | For Cloudinary uploads | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | For Cloudinary uploads | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | For Cloudinary uploads | Cloudinary API secret |

## Data models

### User

Stores name, username, email, password hash, role, phone, address, profile image, location, and farmer categories. The allowed roles are `customer` and `farmer`.

### Product

Stores a numeric product ID, owning farmer, name, image URL/public ID, price, category, unit, and available stock quantity.

### Order

Stores the customer, delivery/contact information, line items, farmer and product references, quantities, prices, total amount, and order status.

### Testimonial

Stores the customer reference and comment text, with timestamps.

### ContactMessage

Stores the sender's name, email, and message, with timestamps.

### Subscription

Stores a unique email address and subscription timestamps.

## Important implementation notes

These notes are based on the source files inspected for this README:

- **Admin functionality:** The inspected user model supports only `customer` and `farmer` roles. The backend does not define an admin role or admin dashboard routes.
- **Access requests:** No access-request model or access-request API route was found in the inspected backend.
- **Payment confirmation:** The order model stores order totals and fulfilment statuses, but no payment method, payment proof, payment status, or admin payment-confirmation workflow was found. Do not describe manual payment confirmation as an existing feature.
- **Authentication hardening:** Passwords are hashed with bcryptjs, but the inspected API routes use user IDs supplied by the client for several operations. Add proper server-side authentication and authorization before using this application in production.
- **Frontend API configuration:** The frontend contains a hard-coded deployed backend URL. Configure this centrally for local, staging, and production environments.
- **Firebase files:** Firebase configuration/helper files are present in `libs/`. The main backend uses MongoDB/Mongoose. Confirm whether the Firebase helper is still needed; it appears separate from the Express/MongoDB API architecture.
- **Tests:** The package scripts currently contain placeholder test commands; no working automated test suite is configured in the package manifests.
- **Secrets:** Keep MongoDB and Cloudinary credentials in environment variables. Review the Firebase web configuration and restrict Firebase security rules appropriately if that service remains in use.

## Possible future improvements

The following are recommendations, not claims about features already implemented:

1. Add authenticated sessions or JWT-based authentication and role-based authorization.
2. Add a secure admin role and protected admin dashboard if administrative workflows are required.
3. Add an access-request collection, review endpoints, and approval/rejection history if access approval is required.
4. Add payment records with payment method, reference/proof, pending/verified/rejected states, and authorized admin confirmation if manual payment verification is required.
5. Validate product stock and order totals on the server for every order.
6. Add automated backend tests and API documentation.
7. Move frontend API configuration into a single environment-aware configuration module.
8. Add deployment instructions and screenshots for the current application.

---

**Project:** FarmHub  
**Repository:** https://github.com/shrushtiyadav/FarmHub

*This documentation reflects the source archive reviewed. Update it whenever the implementation changes.*
