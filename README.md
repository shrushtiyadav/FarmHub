FarmHub 🌱
FarmHub is a frontend marketplace concept that connects local farmers and kirana stores with customers. It showcases fresh groceries, product categories, farmer profiles, shopping cart, authentication, and contact information through a responsive multi-page interface.

Features
🏠 Marketplace homepage with featured products
👩‍🌾 Farmer profiles and specialties
🏪 Local kirana store listings
📦 Product categories
🛒 Shopping cart interface
🔐 Firebase-backed sign-up and login
ℹ️ About and contact pages
📱 Responsive Poppins-based design
Pages
Page	Description
index.html	Homepage and featured products
farmer.html	Farmer profiles
Grocery.html	Kirana store listings
categories.html	Grocery categories
cart.html	Shopping cart
login.html	User login
signup.html	Account creation
about.html	Project mission and vision
contact.html	Contact information
Technologies
HTML5
CSS3
Vanilla JavaScript
Firebase Realtime Database
Google Fonts
Poppins font
Getting Started
1. Clone the repository
bash
git clone https://github.com/shrushtiyadav/Farm_Market_project.git
cd Farm_Market_project
2. Run locally
Open index.html directly in a browser, or serve the project with VS Code Live Server:

bash
npx serve .
Then visit http://localhost:3000.

Authentication
Firebase Realtime Database is used for account creation and login:

Sign-up requests store users under /users
Login retrieves and matches registered email/password entries
Successful login stores user details in localStorage
⚠️ Passwords are currently stored and compared without hashing. Do not use real or sensitive credentials in this demo.

Project Structure
Text
Farm_Market_project/
├── index.html
├── Grocery.html
├── farmer.html
├── categories.html
├── cart.html
├── login.html
├── signup.html
├── about.html
├── contact.html
├── *.css
├── signup.js
├── package.json
├── farmer/
├── home/
└── product/
Known Limitations
Cart controls are static and do not persist data
Checkout is not implemented
Contact form does not submit data
Some navigation links may differ from existing file names
External Firebase configuration and image links require internet access
No automated tests or build process are currently configured
Contributing
Fork the repository
Create a feature branch
Make and test your changes
Open a pull request
License
No license is currently specified for this project.

Author
Shrushti Yadav

GitHub: @shrushtiyadav
Email: shrushtiy57@gmail.co
