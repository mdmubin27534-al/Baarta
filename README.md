> **New version:** see backend/README.md, frontend/README.md and docs/DEPLOYMENT.md. The notes below describe the old Express app.

# Bartaa — Flood Response Platform
### Node.js + Express + EJS Frontend

---

## 📁 Project Structure

```
bartaa-node/
├── server.js              ← Express server & all routes
├── package.json           ← Dependencies
├── public/
│   └── css/
│       └── style.css      ← Your original stylesheet (unchanged)
└── views/
    ├── signin.ejs         ← Public sign in
    ├── signup.ejs         ← Sign up (citizen + locked panels)
    ├── staff-signin.ejs   ← Authority & Admin sign in
    ├── citizen.ejs        ← Citizen home + chatbot
    ├── donate.ejs         ← Donation calculator
    ├── authority.ejs      ← Authority dashboard
    ├── admin.ejs          ← Admin panel
    ├── profile.ejs        ← Profile & logout
    └── logout-success.ejs ← Signed out screen
```

---

## ⚙️ How to run in VS Code

### 1 — Make sure Node.js is installed
Download from https://nodejs.org  (choose LTS)

### 2 — Open this folder in VS Code
```
File → Open Folder → select "bartaa-node"
```

### 3 — Open terminal
```
Ctrl + `  (backtick)
```

### 4 — Install packages
```bash
npm install
```

### 5 — Start the server
```bash
npm run dev
```

### 6 — Open browser
```
http://localhost:3000
```

---

## 🔗 All page URLs

| URL                              | Page                    |
|----------------------------------|-------------------------|
| http://localhost:3000/           | → signin (redirect)     |
| http://localhost:3000/signin     | Public sign in          |
| http://localhost:3000/signup     | Sign up                 |
| http://localhost:3000/staff-signin | Staff sign in         |
| http://localhost:3000/citizen    | Citizen panel           |
| http://localhost:3000/donate     | Donation calculator     |
| http://localhost:3000/authority  | Authority dashboard     |
| http://localhost:3000/admin      | Admin panel             |
| http://localhost:3000/profile    | Profile & logout        |

---

## 📦 Recommended VS Code extensions
- **EJS Language Support** — syntax highlighting for .ejs files
- **Prettier**             — auto format
- **ESLint**               — catch JS errors
- **Thunder Client**       — test API routes (later)

---

## 🚀 Next step — add MongoDB backend
When you're ready to connect real login:
1. `npm install mongoose bcryptjs express-session`
2. Create `/models/User.js`
3. Replace the TODO comments in `server.js` with real DB calls
 