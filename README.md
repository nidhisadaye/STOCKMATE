# StockMate – Inventory Management System

StockMate is a modern inventory management application designed to make it easier to manage products, monitor stock levels, track sales, and organize day-to-day inventory operations through a clean and intuitive dashboard.

The project focuses on providing a smooth user experience with an organized interface, interactive dashboard, and light and dark themes.

## ✨ Features

- **Dashboard:** Overview of inventory statistics, stock movement, inventory distribution, and recent transactions.
- **Product Management:** View, search, sort, and manage product information.
- **Category Management:** Organize products into categories.
- **Supplier Management:** Maintain supplier information.
- **Customer Management:** Manage customer records.
- **Employee Management:** Organize employee information.
- **Dairy Products:** Dedicated section for dairy product records.
- **Purchase Management:** Manage purchase item records.
- **Sales Management:** Track sales and sale items.
- **Payment Management:** View and manage payment records.
- **Warehouse Management:** Organize warehouse information.
- **Stock Transactions:** Monitor inventory-related transactions.
- **Theme Support:** Switch between light and dark modes.
- **Responsive Design:** Interface adapts to desktop, tablet, and mobile screens.
- **Interactive UI:** Smooth animations, visual effects, and interactive components.

## 🛠️ Tech Stack

- React
- TypeScript
- Vite
- CSS
- JavaScript
- React Bits-inspired UI effects

## 📂 Project Structure

```text
STOCKMATE/
│
├── public/
├── src/
│   ├── components/
│   │   └── react-bits/
│   ├── App.tsx
│   ├── data.ts
│   ├── main.tsx
│   └── styles.css
│
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

## 🚀 Getting Started

Follow these steps to run StockMate locally.

### 1. Clone the repository

```bash
git clone https://github.com/nidhisadaye/STOCKMATE.git
```

### 2. Navigate to the project directory

```bash
cd STOCKMATE
```

### 3. Install dependencies

```bash
npm install
```

### 4. Start the development server

```bash
npm run dev
```

Open the local URL displayed in your terminal to access the application.

## 🏗️ Build for Production

To create a production build:

```bash
npm run build
```

To preview the production build locally:

```bash
npm run preview
```

## 💡 Project Overview

StockMate includes a Django backend using the existing SQLite database. After signing in through the Django session, the inventory modules, dashboard totals, and reports load from authenticated Django JSON APIs. The previous `stockmate-demo-v1` browser records are retained and imported once only if every inventory table is empty.

Some presentation-only features remain browser-local: notifications, theme, preference toggles, and quick navigation. The SQL schema has no Purchases header, notification, or preference table, so those records are not sent to Django.

## Run both applications locally

Start Django from the backend project directory:

```powershell
cd C:\Users\Asus\Desktop\DJANGO\myproject
..\myenv\Scripts\python.exe -m pip install -r requirements.txt
..\myenv\Scripts\python.exe manage.py migrate
..\myenv\Scripts\python.exe manage.py runserver
```

In a second terminal, start Vite:

```powershell
cd C:\Users\Asus\Desktop\STOCKMATE
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Vite proxies `/api` requests to Django on `127.0.0.1:8000`.

## 🎯 Project Goals

- Simplify inventory monitoring.
- Improve visibility into stock levels.
- Organize inventory-related information.
- Provide an intuitive and responsive user experience.
- Make inventory operations easier to understand and manage.

## 👩‍💻 Author

**Nidhi Sadaye**

GitHub: [@nidhisadaye](https://github.com/nidhisadaye)

---

*StockMate – Manage your inventory smarter.*