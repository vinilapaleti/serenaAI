# Serena AI - Local Setup Guide

Welcome to your Serena AI application! Follow this quick step-by-step guide to run the full-stack app on your local computer.

## Prerequisites

Ensure you have [Node.js](https://nodejs.org/) (v18 or higher) installed on your computer.

---

## Step-by-Step Installation

### 1. Extract and Open Project Directory
Unzip the downloaded file and open your terminal (Command Prompt, PowerShell, or macOS Terminal) inside the project's root folder:
```bash
cd /path/to/extracted-folder
```

### 2. Install Dependencies
Run the install command to download and set up all required packages (such as React, Express, Vite, and Google Gen AI):
```bash
npm install
```

### 3. Configure local Environment Variables
Rename the `.env.example` file to `.env` or create a new file named `.env` in the root folder, and add your API credentials:
```env
# Absolute secret key for Gemini intelligence
GEMINI_API_KEY=your_gemini_api_key_here
```
*(You can get a Gemini API Key for free from [Google AI Studio](https://aistudio.google.com/))*

---

## How to Run locally

### Start in Development Mode (Recommended)
To run the full-stack server under Vite hot-reloading:
```bash
npm run dev
```

Once started, the console will output:
```text
[Serena AI Server] Full-Stack server is active!
- Local Access: http://localhost:3000
- Network Access (if binding): http://127.0.0.1:3000
```
Open your web browser and go to **[http://localhost:3000](http://localhost:3000)**. 

> ⚠️ **Important Node/Windows warning**: Some operating systems or browser spaces will fail if you visit `http://0.0.0.0:3000` directly. Please always use **`http://localhost:3000`** in your browser.

---

## Troubleshooting Common Errors

### Error: `ADDRINUSE` (Address already in use :::3000)
This error occurs if another application or an active terminal is already using port `3000`.
- **Solution 1**: Close any other development servers, terminal processes, or Docker containers that are running on port `3000`.
- **Solution 2**: Open `server.ts` in a code editor, locate the line `const PORT = 3000;`, modify it to another number (e.g., `const PORT = 3001;`), save the changes, and rerun `npm run dev`.

### Error: `'tsx' is not recognized` or `Cannot find module`
- **Solution**: This means dependencies were not fully installed. Run `npm install` again to guarantee everything is set up.
