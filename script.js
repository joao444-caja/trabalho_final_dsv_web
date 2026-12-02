const API_URL = 'https://trabalho-backend-9s6a.onrender.com/api';

document.addEventListener('DOMContentLoaded', () => {
  const authScreen = document.getElementById('auth-screen');
  const appScreen = document.getElementById('app-screen');

  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const authMessage = document.getElementById('auth-message');

  const chatBox = document.getElementById('chat-box');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const headerUsername = document.getElementById('header-username');
  const profileUsername = document.getElementById('profile-username');
  const avatarInitials = document.getElementById('avatar-initials');
  const logoutBtn = document.getElementById('logout-btn');
  const clearChatBtn = document.getElementById('clear-chat-btn');
  const enableNotifBtn = document.getElementById('enable-notif-btn');

  const userSearchInput = document.getElementById('user-search-input');
  const usersListContainer = document.getElementById('users-list');

  // Referências do Modal de Visualização de Perfil
  const profileModal = document.getElementById('profile-modal');
  const closeProfileModalBtn = document.getElementById('close-profile-modal');
  const modalAvatarContainer = document.getElementById('modal-avatar-container');
  const modalUsername = document.getElementById('modal-username');
  const modalBio = document.getElementById('modal-bio');

  let messageInterval = null;
  let lastMessageCount = null;
  let unreadCount = 0;
  let swRegistration = null;
  let allUsers = [];
  const originalTitle = document.title;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => {
        swRegistration = reg;
      })
      .catch((err) => console.error('Erro ao registrar Service Worker:', err));
  }

  const toastContainer = document.createElement('div');
  toastContainer.id = 'toast-container';
  document.body.appendChild(toastContainer);

  window.addEventListener('focus', () => {
    unreadCount = 0;
    document.title = originalTitle;
  });

  function updateNotifButton() {
    if (!enableNotifBtn || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      enableNotifBtn.textContent = '🔔 Notificações Ativas';
      enableNotifBtn.style.borderColor = '#22c55e';
      enableNotifBtn.style.color = '#22c55e';
    } else if (Notification.permission === 'denied') {
      enableNotifBtn.textContent = '🔕 Bloqueadas no Navegador';
      enableNotifBtn.style.borderColor = '#f87171';
      enableNotifBtn.style.color = '#f87171';
    }
  }

  if (enableNotifBtn) {
    enableNotifBtn.addEventListener('click', async () => {
      if (!('Notification' in window)) {
        alert('Este navegador não suporta notificações do sistema.');
        return;
      }

      const permission = await Notification.requestPermission();
      updateNotifButton();

      if (permission === 'granted') {
        sendSystemNotification('Ping', 'Notificações ativadas com sucesso!');
      } else if (permission === 'denied') {
        alert('Você bloqueou as notificações. Libere nas configurações do navegador.');
      }
    });
  }

  async function sendSystemNotification(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const options = {
      body: body,
      tag: 'ping-chat-msg',
      renotify: true,
      vibrate: [200, 100, 200]
    };

    try {
      const reg = swRegistration || await navigator.serviceWorker?.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, options);
      } else {
        new Notification(title, options);
      }
    } catch (err) {
      try {
        new Notification(title, options);
      } catch (e) {
        console.error('Falha ao exibir notificação do sistema:', e);
      }
    }
  }

  function playNotificationSound() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch (e) {}
  }

  function triggerNotification(sender, content) {
    playNotificationSound();

    const toast = document.createElement('div');
    toast.className = 'toast-notification';
    toast.innerHTML = `<strong>Nova mensagem de ${sender}</strong><span>${content}</span>`;
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);

    sendSystemNotification(`Nova mensagem de ${sender}`, content);

    if (document.hidden) {
      unreadCount++;
      document.title = `(${unreadCount}) Nova mensagem! - ${originalTitle}`;
    }
  }

  function checkAuth() {
    const currentUser = localStorage.getItem('chat_user');
    if (currentUser) {
      if (authScreen) authScreen.style.display = 'none';
      if (appScreen) appScreen.style.display = 'block';
      if (headerUsername) headerUsername.textContent = currentUser;
      if (profileUsername) profileUsername.textContent = currentUser;
      if (avatarInitials) avatarInitials.textContent = currentUser.charAt(0).toUpperCase();

      updateNotifButton();
      loadMessages();
      loadUsers();
      if (!messageInterval) {
        messageInterval = setInterval(loadMessages, 2000);
      }
    } else {
      if (authScreen) authScreen.style.display = 'flex';
      if (appScreen) appScreen.style.display = 'none';
      lastMessageCount = null;
      if (messageInterval) {
        clearInterval(messageInterval);
        messageInterval = null;
      }
    }
  }

  if (tabLogin && tabRegister) {
    tabLogin.addEventListener('click', () => {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      if (loginForm) loginForm.classList.add('active');
      if (registerForm) registerForm.classList.remove('active');
      if (authMessage) authMessage.textContent = '';
    });

    tabRegister.addEventListener('click', () => {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      if (registerForm) registerForm.classList.add('active');
      if (loginForm) loginForm.classList.remove('active');
      if (authMessage) authMessage.textContent = '';
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-user')?.value.trim();
      const password = document.getElementById('login-pass')?.value.trim();

      if (authMessage) {
        authMessage.className = 'auth-message';
        authMessage.textContent = 'Conectando ao servidor...';
      }

      try {
        const res = await fetch(`${API_URL}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (res.ok) {
          localStorage.setItem('chat_user', data.username);
          if (authMessage) authMessage.textContent = '';
          checkAuth();
        } else {
          if (authMessage) {
            authMessage.className = 'auth-message error';
            authMessage.textContent = data.error || 'Usuário ou senha incorretos.';
          }
        }
      } catch (err) {
        if (authMessage) {
          authMessage.className = 'auth-message error';
          authMessage.textContent = 'Erro ao conectar com o servidor.';
        }
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('reg-user')?.value.trim();
      const password = document.getElementById('reg-pass')?.value.trim();

      if (authMessage) {
        authMessage.className = 'auth-message';
        authMessage.textContent = 'Criando conta...';
      }

      try {
        const res = await fetch(`${API_URL}/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (res.ok) {
          if (authMessage) {
            authMessage.className = 'auth-message success';
            authMessage.textContent = 'Conta criada com sucesso! Faça login.';
          }
          if (tabLogin) tabLogin.click();
        } else {
          if (authMessage) {
            authMessage.className = 'auth-message error';
            authMessage.textContent = data.error || 'Erro ao cadastrar.';
          }
        }
      } catch (err) {
        if (authMessage) {
          authMessage.className = 'auth-message error';
          authMessage.textContent = 'Erro de conexão com o servidor.';
        }
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('chat_user');
      checkAuth();
    });
  }

  function openUserProfile(user) {
    if (!profileModal) return;

    const initial = user.username.charAt(0).toUpperCase();
    const avatarBg = user.avatar_color || 'var(--primary)';

    if (user.avatar_url && user.avatar_url.trim() !== '') {
      modalAvatarContainer.style.backgroundColor = 'transparent';
      modalAvatarContainer.innerHTML = `<img src="${user.avatar_url}" alt="${user.username}">`;
    } else {
      modalAvatarContainer.style.backgroundColor = avatarBg;
      modalAvatarContainer.textContent = initial;
    }

    modalUsername.textContent = user.username;

    const hasCustomBio = user.bio && user.bio.trim() !== '' && user.bio !== 'Olá! Estou usando o Ping.';
    modalBio.textContent = hasCustomBio ? user.bio : 'Olá, eu estou dentro do PING!';

    profileModal.style.display = 'flex';
  }

  if (closeProfileModalBtn && profileModal) {
    closeProfileModalBtn.addEventListener('click', () => {
      profileModal.style.display = 'none';
    });

    profileModal.addEventListener('click', (e) => {
      if (e.target === profileModal) {
        profileModal.style.display = 'none';
      }
    });
  }

  async function loadUsers() {
    if (!usersListContainer) return;
    try {
      const res = await fetch(`${API_URL}/users`);
      if (!res.ok) return;
      allUsers = await res.json();
      renderUsers(allUsers);
    } catch (err) {
      console.error('Erro ao carregar usuários:', err);
      usersListContainer.innerHTML = '<span class="empty-users">Erro ao carregar lista.</span>';
    }
  }

  function renderUsers(users) {
    if (!usersListContainer) return;
    usersListContainer.innerHTML = '';

    if (users.length === 0) {
      usersListContainer.innerHTML = '<span class="empty-users">Nenhum usuário encontrado.</span>';
      return;
    }

    users.forEach(user => {
      const item = document.createElement('div');
      item.className = 'user-item';
      const initial = user.username.charAt(0).toUpperCase();
      const avatarBg = user.avatar_color || 'var(--primary)';

      const avatarHtml = user.avatar_url
        ? `<img src="${user.avatar_url}" alt="${user.username}" class="user-item-avatar" style="object-fit: cover;">`
        : `<div class="user-item-avatar" style="background-color: ${avatarBg};">${initial}</div>`;

      item.innerHTML = `
        ${avatarHtml}
        <span class="user-item-name">${user.username}</span>
      `;

      item.addEventListener('click', () => {
        openUserProfile(user);
      });

      usersListContainer.appendChild(item);
    });
  }

  if (userSearchInput) {
    userSearchInput.addEventListener('input', (e) => {
      const term = e.target.value.toLowerCase().trim();
      const filtered = allUsers.filter(u => u.username.toLowerCase().includes(term));
      renderUsers(filtered);
    });
  }

  async function loadMessages() {
    const currentUser = localStorage.getItem('chat_user');
    if (!currentUser || !chatBox) return;

    try {
      const res = await fetch(`${API_URL}/messages`);
      const messages = await res.json();

      if (lastMessageCount !== null && messages.length > lastMessageCount) {
        const newMessages = messages.slice(lastMessageCount);
        newMessages.forEach(msg => {
          const senderName = msg.username || msg.sender;
          if (senderName !== currentUser) {
            triggerNotification(senderName, msg.content);
          }
        });
      }
      lastMessageCount = messages.length;

      chatBox.innerHTML = '';

      messages.forEach(msg => {
        const msgDiv = document.createElement('div');
        const senderName = msg.username || msg.sender;
        const isMe = senderName === currentUser;

        msgDiv.className = `message ${isMe ? 'sent' : 'received'}`;
        const senderHtml = isMe ? '' : `<small class="sender-name">${senderName}</small>`;
        msgDiv.innerHTML = `${senderHtml}<span>${msg.content}</span>`;

        chatBox.appendChild(msgDiv);
      });

      chatBox.scrollTop = chatBox.scrollHeight;
    } catch (err) {
      console.error('Erro ao carregar mensagens:', err);
    }
  }

  if (chatForm) {
    chatForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentUser = localStorage.getItem('chat_user');
      const content = chatInput?.value.trim();

      if (!content || !currentUser) return;

      try {
        await fetch(`${API_URL}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: currentUser,
            content: content,
            sender: currentUser
          })
        });

        if (chatInput) chatInput.value = '';
        await loadMessages();
      } catch (err) {
        console.error('Erro ao enviar mensagem:', err);
      }
    });
  }

  if (clearChatBtn) {
    clearChatBtn.addEventListener('click', async () => {
      if (confirm('Tem certeza que deseja apagar o histórico?')) {
        try {
          await fetch(`${API_URL}/messages`, { method: 'DELETE' });
          lastMessageCount = 0;
          await loadMessages();
        } catch (err) {
          console.error('Erro ao apagar histórico:', err);
        }
      }
    });
  }

  checkAuth();
});