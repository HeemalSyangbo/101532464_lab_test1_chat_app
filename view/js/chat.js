$(function() {
  const session = localStorage.getItem('chatSession');
  if (!session) {
    window.location.href = '/login';
    return;
  }
  let userData;
  try {
    userData = JSON.parse(session);
  } catch (e) {
    window.location.href = '/login';
    return;
  }
  const username = userData.username;
  if (!username) {
    window.location.href = '/login';
    return;
  }

  let currentRoom = null;
  let currentTab = 'room';
  let privateRecipient = null;
  let typingTimeout = null;

  const socket = io();

  $('#usernameDisplay').text(username);
  socket.emit('register', username);

  socket.on('connect', () => console.log('Connected to chat server'));
  socket.on('disconnect', () => console.log('Disconnected from chat server'));

  // Logout
  $('#logoutBtn').on('click', () => {
    localStorage.removeItem('chatSession');
    window.location.href = '/login';
  });

  // Load rooms
  fetch('/api/rooms')
    .then(r => r.json())
    .then(rooms => {
      const html = rooms.map(r => `<div class="list-group-item room-item" data-room="${r}">${r}</div>`).join('');
      $('#roomList').html(html);
      $('#roomList .room-item').on('click', function() {
        const room = $(this).data('room');
        joinRoom(room);
      });
    });

  // Load users for private chat
  fetch('/api/auth/users')
    .then(r => r.json())
    .then(users => {
      const others = users.filter(u => u !== username);
      const opts = others.map(u => `<option value="${u}">${u}</option>`).join('');
      $('#privateUserSelect').append(opts);
    });

  function joinRoom(room) {
    if (currentRoom === room) return;
    socket.emit('leave-room');
    currentRoom = room;
    socket.emit('join-room', room);
    $('#roomDisplay').text('Room: ' + room);
    $('#leaveRoomBtn').prop('disabled', false);
    $('#roomList .room-item').removeClass('active').filter(`[data-room="${room}"]`).addClass('active');
    loadRoomMessages(room);
    if (currentTab === 'room') {
      $('#messagesArea').html('');
      $('#messageInput').prop('placeholder', 'Type a message in ' + room + '...');
    }
  }

  function loadRoomMessages(room) {
    fetch(`/api/rooms/${encodeURIComponent(room)}/messages`)
      .then(r => r.json())
      .then(messages => {
        if (currentTab === 'room' && currentRoom === room) {
          renderRoomMessages(messages);
        }
      });
  }

  function renderRoomMessages(messages) {
    const html = messages.map(m => {
      const isOwn = m.from_user === username;
      const time = new Date(m.date_sent).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `<div class="msg ${isOwn ? 'own' : 'other'}"><div class="meta">${m.from_user} · ${time}</div>${escapeHtml(m.message)}</div>`;
    }).join('');
    $('#messagesArea').html(html);
    scrollToBottom();
  }

  function loadPrivateMessages(otherUser) {
    fetch(`/api/private/${encodeURIComponent(username)}/${encodeURIComponent(otherUser)}/messages`)
      .then(r => r.json())
      .then(messages => {
        if (currentTab === 'private' && privateRecipient === otherUser) {
          renderPrivateMessages(messages);
        }
      });
  }

  function renderPrivateMessages(messages) {
    const html = messages.map(m => {
      const isOwn = m.from_user === username;
      const time = new Date(m.date_sent).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `<div class="msg ${isOwn ? 'own' : 'other'}"><div class="meta">${m.from_user} → ${m.to_user} · ${time}</div>${escapeHtml(m.message)}</div>`;
    }).join('');
    $('#messagesArea').html(html);
    scrollToBottom();
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function scrollToBottom() {
    const el = document.getElementById('messagesArea');
    el.scrollTop = el.scrollHeight;
  }

  socket.on('room-joined', (room) => {
    if (currentTab === 'room') {
      loadRoomMessages(room);
    }
  });

  socket.on('room-message', (data) => {
    if (currentTab === 'room' && currentRoom === data.room) {
      const isOwn = data.from_user === username;
      const time = new Date(data.date_sent).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const msgHtml = `<div class="msg ${isOwn ? 'own' : 'other'}"><div class="meta">${data.from_user} · ${time}</div>${escapeHtml(data.message)}</div>`;
      $('#messagesArea').append(msgHtml);
      scrollToBottom();
    }
  });

  socket.on('private-message', (data) => {
    const isToMe = data.to_user === username;
    const isFromMe = data.from_user === username;
    const show = (currentTab === 'private' && ((isToMe && privateRecipient === data.from_user) || (isFromMe && privateRecipient === data.to_user)));
    if (show) {
      const isOwn = data.from_user === username;
      const time = new Date(data.date_sent).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const msgHtml = `<div class="msg ${isOwn ? 'own' : 'other'}"><div class="meta">${data.from_user} → ${data.to_user} · ${time}</div>${escapeHtml(data.message)}</div>`;
      $('#messagesArea').append(msgHtml);
      scrollToBottom();
    }
  });

  // Typing indicators - room
  socket.on('user-typing-room', (data) => {
    if (currentTab === 'room' && currentRoom === data.room && data.username !== username) {
      $('#typingIndicator').text(data.username + ' is typing...');
    }
  });
  socket.on('user-stopped-typing-room', (data) => {
    if (currentTab === 'room' && currentRoom === data.room) {
      $('#typingIndicator').text('');
    }
  });

  // Typing indicators - private
  socket.on('user-typing-private', (data) => {
    if (currentTab === 'private' && privateRecipient === data.to_user && data.from_user !== username) {
      $('#typingIndicator').text(data.from_user + ' is typing...');
    }
  });
  socket.on('user-stopped-typing-private', (data) => {
    if (currentTab === 'private' && privateRecipient === data.to_user) {
      $('#typingIndicator').text('');
    }
  });

  // Tabs
  $('.nav-link[data-tab]').on('click', function(e) {
    e.preventDefault();
    const tab = $(this).data('tab');
    currentTab = tab;
    $('.nav-link[data-tab]').removeClass('active');
    $(this).addClass('active');
    $('#typingIndicator').text('');
    if (tab === 'room') {
      $('#privatePanel').addClass('d-none');
      privateRecipient = null;
      $('#messagesArea').html('');
      $('#messageInput').prop('placeholder', currentRoom ? 'Type a message in ' + currentRoom + '...' : 'Join a room first');
      if (currentRoom) loadRoomMessages(currentRoom);
    } else {
      $('#privatePanel').removeClass('d-none');
      $('#messageInput').prop('placeholder', 'Select a user to message...');
      $('#messagesArea').html('');
    }
  });

  $('#privateUserSelect').on('change', function() {
    const u = $(this).val();
    privateRecipient = u || null;
    $('#typingIndicator').text('');
    if (u) {
      $('#messageInput').prop('placeholder', 'Private message to ' + u + '...');
      loadPrivateMessages(u);
    } else {
      $('#messagesArea').html('');
      $('#messageInput').prop('placeholder', 'Select a user to message...');
    }
  });

  // Leave room
  $('#leaveRoomBtn').on('click', () => {
    socket.emit('leave-room');
    currentRoom = null;
    $('#roomDisplay').text('No room selected');
    $('#leaveRoomBtn').prop('disabled', true);
    $('#roomList .room-item').removeClass('active');
    if (currentTab === 'room') {
      $('#messagesArea').html('');
      $('#messageInput').prop('placeholder', 'Join a room first');
    }
  });

  // Send message
  function sendMessage() {
    const text = $('#messageInput').val().trim();
    if (!text) return;

    if (currentTab === 'room') {
      if (!currentRoom) {
        alert('Please join a room first');
        return;
      }
      socket.emit('room-message', { room: currentRoom, message: text });
    } else {
      if (!privateRecipient) {
        alert('Please select a user to message');
        return;
      }
      socket.emit('private-message', { to_user: privateRecipient, message: text });
    }
    $('#messageInput').val('');
  }

  $('#sendBtn').on('click', sendMessage);
  $('#messageInput').on('keypress', function(e) {
    if (e.which === 13) sendMessage();
  });

  // Typing indicator emit
  $('#messageInput').on('input', function() {
    const text = $(this).val();
    if (currentTab === 'room' && currentRoom) {
      if (text) socket.emit('typing-room', currentRoom);
      else socket.emit('stop-typing-room', currentRoom);
    } else if (currentTab === 'private' && privateRecipient) {
      if (text) socket.emit('typing-private', { to_user: privateRecipient });
      else socket.emit('stop-typing-private', { to_user: privateRecipient });
    }
    clearTimeout(typingTimeout);
    if (text) {
      typingTimeout = setTimeout(() => {
        if (currentTab === 'room' && currentRoom) socket.emit('stop-typing-room', currentRoom);
        else if (currentTab === 'private' && privateRecipient) socket.emit('stop-typing-private', { to_user: privateRecipient });
      }, 1500);
    }
  });
});
