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

  let messageInterval = null;

  function checkAuth() {
    const currentUser = localStorage.getItem('chat_user');
    if (currentUser) {
      if (authScreen) authScreen.style.display = 'none';
      if (appScreen) appScreen.style.display = 'block';
      if (headerUsername) headerUsername.textContent = currentUser;
      if (profileUsername) profileUsername.textContent = currentUser;
      if (avatarInitials) avatarInitials.textContent = currentUser.charAt(0).toUpperCase();
      loadMessages();
      if (!messageInterval) {
        messageInterval = setInterval(loadMessages, 2000);
      }
    } else {
      if (authScreen) authScreen.style.display = 'flex';
      if (appScreen) appScreen.style.display = 'none';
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

  async function loadMessages() {
    const currentUser = localStorage.getItem('chat_user');
    if (!currentUser || !chatBox) return;

    try {
      const res = await fetch(`${API_URL}/messages`);
      const messages = await res.json();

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
          await loadMessages();
        } catch (err) {
          console.error('Erro ao apagar histórico:', err);
        }
      }
    });
  }

  checkAuth();
});