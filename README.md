# Chat Application - Lab Test 1

A real-time web chat application with user authentication, room-based group messaging, private messaging, and MongoDB persistence.

## Tech Stack

- **Backend:** Node.js, Express, Socket.io, Mongoose
- **Frontend:** HTML5, CSS, Bootstrap, jQuery, Fetch API
- **Database:** MongoDB (Atlas or local)

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment:**
   - Copy `.env.example` to `.env`
   - Set `MONGODB_URI` (e.g., `mongodb://localhost:27017/chat_app` or your Atlas connection string)
   - Optionally set `PORT` (default: 3000)

3. **Start MongoDB** (if using local):
   - Ensure MongoDB is running on your system

4. **Run the server:**
   ```bash
   npm start
   ```

5. **Open the app:** Navigate to `http://localhost:3000`

## Features

- **Signup** – Create account with unique username (stored in MongoDB)
- **Login** – Authenticate and persist session via localStorage
- **Room Chat** – Join predefined rooms (devops, cloud computing, covid19, sports, nodeJS, general), send/receive messages in real time
- **Private Messaging** – Send direct messages to other users in real time
- **Typing Indicator** – Shows when another user is typing (room and private chat)
- **Message Persistence** – All messages stored in MongoDB

## MongoDB Collections

- **users** – User details (username, firstname, lastname, password, createon)
- **groupmessages** – Room messages (from_user, room, message, date_sent)
- **privatemessages** – Private messages (from_user, to_user, message, date_sent)

## GitHub Repository

Create a repo named: `<studentID>_lab_test1_chat_app`

Do not commit `.env` (it is in `.gitignore`).
