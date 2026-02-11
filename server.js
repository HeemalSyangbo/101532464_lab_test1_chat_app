require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const path = require('path');

const authRoutes = require('./routes/auth');
const User = require('./models/User');
const GroupMessage = require('./models/GroupMessage');
const PrivateMessage = require('./models/PrivateMessage');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/chat_app';

// Predefined rooms
const PREDEFINED_ROOMS = ['devops', 'cloud computing', 'covid19', 'sports', 'nodeJS', 'general'];

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, 'view')));

// API Routes
app.use('/api/auth', authRoutes);

// Serve HTML pages
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'view', 'login.html'));
});
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'view', 'login.html'));
});
app.get('/signup', (req, res) => {
  res.sendFile(path.join(__dirname, 'view', 'signup.html'));
});
app.get('/chat', (req, res) => {
  res.sendFile(path.join(__dirname, 'view', 'chat.html'));
});

// API: Get predefined rooms
app.get('/api/rooms', (req, res) => {
  res.json(PREDEFINED_ROOMS);
});

// API: Get room messages (history)
app.get('/api/rooms/:room/messages', async (req, res) => {
  try {
    const messages = await GroupMessage.find({ room: req.params.room })
      .sort({ date_sent: 1 })
      .limit(100)
      .lean();
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API: Get private messages between two users
app.get('/api/private/:user1/:user2/messages', async (req, res) => {
  try {
    const { user1, user2 } = req.params;
    const messages = await PrivateMessage.find({
      $or: [
        { from_user: user1, to_user: user2 },
        { from_user: user2, to_user: user1 }
      ]
    })
      .sort({ date_sent: 1 })
      .limit(100)
      .lean();
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Socket.io: map socket id to username
const socketToUser = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('register', (username) => {
    socketToUser.set(socket.id, username);
    socket.username = username;
    socket.join(`user:${username}`);
  });

  socket.on('join-room', async (room) => {
    socket.leaveAll();
    socket.join(room);
    socket.currentRoom = room;
    socket.emit('room-joined', room);
  });

  socket.on('leave-room', () => {
    if (socket.currentRoom) {
      socket.leave(socket.currentRoom);
      socket.currentRoom = null;
    }
  });

  socket.on('room-message', async (data) => {
    const { room, message } = data;
    const username = socket.username || socketToUser.get(socket.id);
    if (!username || !room || !message) return;

    const msg = new GroupMessage({ from_user: username, room, message });
    await msg.save();

    io.to(room).emit('room-message', {
      from_user: username,
      room,
      message,
      date_sent: msg.date_sent
    });
  });

  socket.on('typing-room', (room) => {
    const username = socket.username || socketToUser.get(socket.id);
    if (username) {
      socket.to(room).emit('user-typing-room', { username, room });
    }
  });

  socket.on('stop-typing-room', (room) => {
    const username = socket.username || socketToUser.get(socket.id);
    if (username) {
      socket.to(room).emit('user-stopped-typing-room', { username, room });
    }
  });

  // Private messaging
  socket.on('private-message', async (data) => {
    const { to_user, message } = data;
    const from_user = socket.username || socketToUser.get(socket.id);
    if (!from_user || !to_user || !message) return;

    const msg = new PrivateMessage({ from_user, to_user, message });
    await msg.save();

    const payload = { from_user, to_user, message, date_sent: msg.date_sent };

    // Send to sender (their own UI)
    socket.emit('private-message', payload);

    // Find recipient's socket and send
    const recipientSockets = await io.in(`user:${to_user}`).fetchSockets();
    recipientSockets.forEach(s => s.emit('private-message', payload));
  });

  socket.on('join-private', (username) => {
    socket.join(`user:${username}`);
  });

  socket.on('typing-private', (data) => {
    const from_user = socket.username || socketToUser.get(socket.id);
    if (from_user) {
      io.to(`user:${data.to_user}`).emit('user-typing-private', { from_user, to_user: data.to_user });
    }
  });

  socket.on('stop-typing-private', (data) => {
    const from_user = socket.username || socketToUser.get(socket.id);
    if (from_user) {
      io.to(`user:${data.to_user}`).emit('user-stopped-typing-private', { from_user, to_user: data.to_user });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    socketToUser.delete(socket.id);
  });
});

// MongoDB connection and server start
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    server.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  });
