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
  const scrollBottomBtn = document.getElementById('scroll-bottom-btn');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const headerUsername = document.getElementById('header-username');
  const profileUsername = document.getElementById('profile-username');
  const profileSidebarBio = document.getElementById('profile-sidebar-bio');
  const avatarInitials = document.getElementById('avatar-initials');
  const logoutBtn = document.getElementById('logout-btn');
  const clearChatBtn = document.getElementById('clear-chat-btn');
  const enableNotifBtn = document.getElementById('enable-notif-btn');

  const userSearchInput = document.getElementById('user-search-input');
  const usersListContainer = document.getElementById('users-list');

  const profileModal = document.getElementById('profile-modal');
  const closeProfileModalBtn = document.getElementById('close-profile-modal');
  const modalAvatarContainer = document.getElementById('modal-avatar-container');
  const modalUsername = document.getElementById('modal-username');
  const modalBio = document.getElementById('modal-bio');
  const modalSendDmBtn = document.getElementById('modal-send-dm-btn');

  const openEditProfileBtn = document.getElementById('open-edit-profile-btn');
  const editProfileModal = document.getElementById('edit-profile-modal');
  const closeEditModalBtn = document.getElementById('close-edit-modal');
  const editProfileForm = document.getElementById('edit-profile-form');
  const editAvatarPreview = document.getElementById('edit-avatar-preview');
  const editAvatarFile = document.getElementById('edit-avatar-file');
  const removeAvatarBtn = document.getElementById('remove-avatar-btn');
  const editAvatarUrl = document.getElementById('edit-avatar-url');
  const editAvatarColor = document.getElementById('edit-avatar-color');
  const editUsernameInput = document.getElementById('edit-username');
  const editBioInput = document.getElementById('edit-bio');
  const editProfileMsg = document.getElementById('edit-profile-msg');

  let messageInterval = null;
  let lastMessageCount = null;
  let lastMessagesSnapshot = '';
  let unreadCount = 0;
  let swRegistration = null;
  let allUsers = [];
  let currentUserProfile = null;
  const originalTitle = document.title;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => { swRegistration = reg; })
      .catch((err) => console.error('Erro SW:', err));
  }

  const toastContainer = document.createElement('div');
  toastContainer.id = 'toast-container';
  document.body.appendChild(toastContainer);

  window.addEventListener('focus', () => {
    unreadCount = 0;
    document.title = originalTitle;
  });

  if (chatBox && scrollBottomBtn) {
    chatBox.addEventListener('scroll', () => {
      const distanceFromBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight;
      scrollBottomBtn.style.display = distanceFromBottom > 120 ? 'flex' : 'none';
    });

    scrollBottomBtn.addEventListener('click', () => {
      chatBox.scrollTo({ top: chatBox.scrollHeight, behavior: 'smooth' });
      scrollBottomBtn.style.display = 'none';
    });
  }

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
      if (!('Notification' in window)) return alert('Navegador sem suporte.');
      const permission = await Notification.requestPermission();
      updateNotifButton();
      if (permission === 'granted') sendSystemNotification('Ping', 'Notificações ativadas!');
    });
  }

  async function sendSystemNotification(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const options = { body, tag: 'ping-chat-msg', renotify: true, vibrate: [200, 100, 200] };
    try {
      const reg = swRegistration || await navigator.serviceWorker?.getRegistration();
      if (reg && reg.showNotification) await reg.showNotification(title, options);
      else new Notification(title, options);
    } catch (err) {
      try { new Notification(title, options); } catch (e) {}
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

  function updateSidebarProfileUI(userObj) {
    const username = userObj.username || localStorage.getItem('chat_user') || 'Usuário';
    const initial = username.charAt(0).toUpperCase();
    const bgColor = userObj.avatar_color || '#3b82f6';
    const hasCustomBio = userObj.bio && userObj.bio.trim() !== '' && userObj.bio !== 'Olá! Estou usando o Ping.';

    if (headerUsername) headerUsername.textContent = username;
    if (profileUsername) profileUsername.textContent = username;
    if (profileSidebarBio) {
      profileSidebarBio.textContent = hasCustomBio ? userObj.bio : 'Olá, eu estou dentro do PING!';
    }

    if (avatarInitials) {
      if (userObj.avatar_url && userObj.avatar_url.trim() !== '') {
        avatarInitials.style.backgroundColor = 'transparent';
        avatarInitials.innerHTML = `<img src="${userObj.avatar_url}" alt="${username}">`;
      } else {
        avatarInitials.style.backgroundColor = bgColor;
        avatarInitials.textContent = initial;
      }
    }
  }

  function checkAuth() {
    const currentUser = localStorage.getItem('chat_user');
    if (currentUser) {
      if (authScreen) authScreen.style.display = 'none';
      if (appScreen) appScreen.style.display = 'block';
      updateSidebarProfileUI({ username: currentUser });
      updateNotifButton();
      loadMessages(true);
      loadUsers();
      if (!messageInterval) messageInterval = setInterval(() => loadMessages(false), 2000);
    } else {
      if (authScreen) authScreen.style.display = 'flex';
      if (appScreen) appScreen.style.display = 'none';
      lastMessageCount = null;
      lastMessagesSnapshot = '';
      currentUserProfile = null;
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
        } else if (authMessage) {
          authMessage.className = 'auth-message error';
          authMessage.textContent = data.error || 'Usuário ou senha incorretos.';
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
        } else if (authMessage) {
          authMessage.className = 'auth-message error';
          authMessage.textContent = data.error || 'Erro ao cadastrar.';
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
    const currentUser = localStorage.getItem('chat_user');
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

    if (modalSendDmBtn) {
      if (user.username === currentUser) {
        modalSendDmBtn.style.display = 'none';
      } else {
        modalSendDmBtn.style.display = 'block';
        modalSendDmBtn.onclick = () => {
          window.location.href = `dm.html?user=${encodeURIComponent(user.username)}`;
        };
      }
    }

    profileModal.style.display = 'flex';
  }

  if (closeProfileModalBtn && profileModal) {
    closeProfileModalBtn.addEventListener('click', () => { profileModal.style.display = 'none'; });
    profileModal.addEventListener('click', (e) => {
      if (e.target === profileModal) profileModal.style.display = 'none';
    });
  }

  function updateEditAvatarPreview() {
    if (!editAvatarPreview) return;
    const url = editAvatarUrl?.value.trim();
    const color = editAvatarColor?.value || '#3b82f6';
    const name = editUsernameInput?.value.trim() || localStorage.getItem('chat_user') || 'U';

    if (url) {
      editAvatarPreview.style.backgroundColor = 'transparent';
      editAvatarPreview.innerHTML = `<img src="${url}" alt="Preview">`;
    } else {
      editAvatarPreview.style.backgroundColor = color;
      editAvatarPreview.textContent = name.charAt(0).toUpperCase();
    }
  }

  if (openEditProfileBtn && editProfileModal) {
    openEditProfileBtn.addEventListener('click', () => {
      const currentUser = localStorage.getItem('chat_user');
      const profile = currentUserProfile || allUsers.find(u => u.username === currentUser) || {
        username: currentUser,
        bio: '',
        avatar_url: '',
        avatar_color: '#3b82f6'
      };

      editUsernameInput.value = profile.username || currentUser;
      const isDefaultBio = !profile.bio || profile.bio === 'Olá! Estou usando o Ping.' || profile.bio === 'Olá, eu estou dentro do PING!';
      editBioInput.value = isDefaultBio ? '' : profile.bio;
      editAvatarUrl.value = profile.avatar_url || '';
      editAvatarColor.value = profile.avatar_color || '#3b82f6';
      if (editProfileMsg) editProfileMsg.textContent = '';

      updateEditAvatarPreview();
      editProfileModal.style.display = 'flex';
    });
  }

  if (closeEditModalBtn && editProfileModal) {
    closeEditModalBtn.addEventListener('click', () => { editProfileModal.style.display = 'none'; });
    editProfileModal.addEventListener('click', (e) => {
      if (e.target === editProfileModal) editProfileModal.style.display = 'none';
    });
  }

  if (editAvatarUrl) editAvatarUrl.addEventListener('input', updateEditAvatarPreview);
  if (editAvatarColor) editAvatarColor.addEventListener('input', updateEditAvatarPreview);
  if (editUsernameInput) editUsernameInput.addEventListener('input', updateEditAvatarPreview);

  if (removeAvatarBtn) {
    removeAvatarBtn.addEventListener('click', () => {
      if (editAvatarUrl) editAvatarUrl.value = '';
      if (editAvatarFile) editAvatarFile.value = '';
      updateEditAvatarPreview();
    });
  }

  if (editAvatarFile) {
    editAvatarFile.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxSize = 200;
          let width = img.width;
          let height = img.height;
          if (width > height && width > maxSize) {
            height *= maxSize / width;
            width = maxSize;
          } else if (height > maxSize) {
            width *= maxSize / height;
            height = maxSize;
          }
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          if (editAvatarUrl) editAvatarUrl.value = canvas.toDataURL('image/jpeg', 0.8);
          updateEditAvatarPreview();
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  if (editProfileForm) {
    editProfileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentUsername = localStorage.getItem('chat_user');
      const newUsername = editUsernameInput?.value.trim();
      const bio = editBioInput?.value.trim();
      const avatar_url = editAvatarUrl?.value.trim();
      const avatar_color = editAvatarColor?.value || '#3b82f6';
      if (!newUsername) return;

      if (editProfileMsg) {
        editProfileMsg.className = 'auth-message';
        editProfileMsg.textContent = 'Salvando alterações...';
      }

      try {
        const res = await fetch(`${API_URL}/users/profile`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentUsername, newUsername, bio, avatar_url, avatar_color })
        });
        const data = await res.json();

        if (res.ok) {
          localStorage.setItem('chat_user', data.username);
          currentUserProfile = data;
          updateSidebarProfileUI(data);
          await loadUsers();
          await loadMessages(false);
          editProfileModal.style.display = 'none';
        } else if (editProfileMsg) {
          editProfileMsg.className = 'auth-message error';
          editProfileMsg.textContent = data.error || 'Erro ao salvar perfil.';
        }
      } catch (err) {
        if (editProfileMsg) {
          editProfileMsg.className = 'auth-message error';
          editProfileMsg.textContent = 'Erro de conexão com o servidor.';
        }
      }
    });
  }

  async function loadUsers() {
    if (!usersListContainer) return;
    const currentUser = localStorage.getItem('chat_user');
    try {
      const res = await fetch(`${API_URL}/users`);
      if (!res.ok) return;
      allUsers = await res.json();
      const me = allUsers.find(u => u.username === currentUser);
      if (me) {
        currentUserProfile = me;
        updateSidebarProfileUI(me);
      }
      renderUsers(allUsers);
    } catch (err) {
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

      item.innerHTML = `${avatarHtml}<span class="user-item-name">${user.username}</span>`;
      item.addEventListener('click', () => openUserProfile(user));
      usersListContainer.appendChild(item);
    });
  }

  if (userSearchInput) {
    userSearchInput.addEventListener('input', (e) => {
      const term = e.target.value.toLowerCase().trim();
      renderUsers(allUsers.filter(u => u.username.toLowerCase().includes(term)));
    });
  }

  async function loadMessages(forceScroll = false) {
    const currentUser = localStorage.getItem('chat_user');
    if (!currentUser || !chatBox) return;

    try {
      const res = await fetch(`${API_URL}/messages`);
      const messages = await res.json();

      if (lastMessageCount !== null && messages.length > lastMessageCount) {
        messages.slice(lastMessageCount).forEach(msg => {
          const senderName = msg.username || msg.sender;
          if (senderName !== currentUser) triggerNotification(senderName, msg.content);
        });
      }
      lastMessageCount = messages.length;

      const snapshot = JSON.stringify(messages);
      if (!forceScroll && snapshot === lastMessagesSnapshot) return;
      lastMessagesSnapshot = snapshot;

      const distanceFromBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight;
      const isNearBottom = distanceFromBottom < 100 || forceScroll;
      const previousScrollTop = chatBox.scrollTop;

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

      if (isNearBottom) {
        chatBox.scrollTop = chatBox.scrollHeight;
        if (scrollBottomBtn) scrollBottomBtn.style.display = 'none';
      } else {
        chatBox.scrollTop = previousScrollTop;
        if (scrollBottomBtn) scrollBottomBtn.style.display = 'flex';
      }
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
          body: JSON.stringify({ username: currentUser, content, sender: currentUser })
        });
        if (chatInput) chatInput.value = '';
        await loadMessages(true);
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
          lastMessagesSnapshot = '';
          await loadMessages(true);
        } catch (err) {
          console.error('Erro ao apagar histórico:', err);
        }
      }
    });
  }

  checkAuth();
});