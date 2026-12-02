const API_URL = 'https://trabalho-backend-9s6a.onrender.com/api';

document.addEventListener('DOMContentLoaded', () => {
  const currentUser = localStorage.getItem('chat_user');

  // Se não estiver logado, volta para a tela de login
  if (!currentUser) {
    window.location.href = 'index.html';
    return;
  }

  const headerUsername = document.getElementById('header-username');
  const dmPeerAvatar = document.getElementById('dm-peer-avatar');
  const dmPeerName = document.getElementById('dm-peer-name');
  const dmPeerBio = document.getElementById('dm-peer-bio');
  const dmChatBox = document.getElementById('dm-chat-box');
  const dmScrollBottomBtn = document.getElementById('dm-scroll-bottom-btn');
  const dmForm = document.getElementById('dm-form');
  const dmInput = document.getElementById('dm-input');
  const dmSendBtn = document.getElementById('dm-send-btn');
  const dmUserSearch = document.getElementById('dm-user-search');
  const dmUsersList = document.getElementById('dm-users-list');

  if (headerUsername) headerUsername.textContent = currentUser;

  let allUsers = [];
  let activePeer = null;
  let dmInterval = null;
  let lastDmCount = null;
  let lastDmSnapshot = '';

  // Lê o parâmetro ?user=NomeDaPessoa da URL (se vier do botão do perfil)
  const urlParams = new URLSearchParams(window.location.search);
  const initialUserFromUrl = urlParams.get('user');

  // Controle de rolagem inteligente + botão descer
  if (dmChatBox && dmScrollBottomBtn) {
    dmChatBox.addEventListener('scroll', () => {
      const distanceFromBottom = dmChatBox.scrollHeight - dmChatBox.scrollTop - dmChatBox.clientHeight;
      dmScrollBottomBtn.style.display = distanceFromBottom > 120 ? 'flex' : 'none';
    });

    dmScrollBottomBtn.addEventListener('click', () => {
      dmChatBox.scrollTo({ top: dmChatBox.scrollHeight, behavior: 'smooth' });
      dmScrollBottomBtn.style.display = 'none';
    });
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

  function selectConversation(userObj) {
    activePeer = userObj.username;
    lastDmCount = null;
    lastDmSnapshot = '';

    // Atualiza a URL sem recarregar a página
    const newUrl = `${window.location.pathname}?user=${encodeURIComponent(activePeer)}`;
    window.history.replaceState({}, '', newUrl);

    // Atualiza o cabeçalho do chat privado
    const initial = userObj.username.charAt(0).toUpperCase();
    const bgColor = userObj.avatar_color || 'var(--primary)';
    const hasCustomBio = userObj.bio && userObj.bio.trim() !== '' && userObj.bio !== 'Olá! Estou usando o Ping.';

    if (dmPeerAvatar) {
      if (userObj.avatar_url && userObj.avatar_url.trim() !== '') {
        dmPeerAvatar.style.backgroundColor = 'transparent';
        dmPeerAvatar.innerHTML = `<img src="${userObj.avatar_url}" alt="${userObj.username}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;
      } else {
        dmPeerAvatar.style.backgroundColor = bgColor;
        dmPeerAvatar.textContent = initial;
      }
    }

    if (dmPeerName) dmPeerName.textContent = userObj.username;
    if (dmPeerBio) dmPeerBio.textContent = hasCustomBio ? userObj.bio : 'Olá, eu estou dentro do PING!';

    // Habilita o campo de envio
    if (dmInput) {
      dmInput.disabled = false;
      dmInput.placeholder = `Mensagem privada para ${userObj.username}...`;
      dmInput.focus();
    }
    if (dmSendBtn) dmSendBtn.disabled = false;

    // Destaca o contato ativo na lista lateral
    renderContacts(allUsers);

    // Carrega mensagens e inicia o polling a cada 2 segundos
    loadPrivateMessages(true);
    if (dmInterval) clearInterval(dmInterval);
    dmInterval = setInterval(() => loadPrivateMessages(false), 2000);
  }

  async function loadContacts() {
    if (!dmUsersList) return;
    try {
      const res = await fetch(`${API_URL}/users`);
      if (!res.ok) return;
      const users = await res.json();

      // Filtra para não mostrar você mesmo na lista de DM
      allUsers = users.filter(u => u.username !== currentUser);
      renderContacts(allUsers);

      // Se a URL já trouxe ?user=Alguem, abre essa conversa automaticamente
      if (initialUserFromUrl) {
        const target = allUsers.find(u => u.username.toLowerCase() === initialUserFromUrl.toLowerCase());
        if (target) {
          selectConversation(target);
        }
      }
    } catch (err) {
      console.error('Erro ao carregar contatos:', err);
      dmUsersList.innerHTML = '<span class="empty-users">Erro ao carregar contatos.</span>';
    }
  }

  function renderContacts(users) {
    if (!dmUsersList) return;
    dmUsersList.innerHTML = '';

    if (users.length === 0) {
      dmUsersList.innerHTML = '<span class="empty-users">Nenhum outro usuário encontrado.</span>';
      return;
    }

    users.forEach(user => {
      const item = document.createElement('div');
      item.className = 'user-item';

      if (activePeer === user.username) {
        item.style.backgroundColor = 'rgba(59, 130, 246, 0.2)';
        item.style.borderLeft = '3px solid var(--primary)';
      }

      const initial = user.username.charAt(0).toUpperCase();
      const avatarBg = user.avatar_color || 'var(--primary)';
      const avatarHtml = user.avatar_url
        ? `<img src="${user.avatar_url}" alt="${user.username}" class="user-item-avatar" style="object-fit: cover;">`
        : `<div class="user-item-avatar" style="background-color: ${avatarBg};">${initial}</div>`;

      item.innerHTML = `${avatarHtml}<span class="user-item-name">${user.username}</span>`;
      item.addEventListener('click', () => selectConversation(user));
      dmUsersList.appendChild(item);
    });
  }

  if (dmUserSearch) {
    dmUserSearch.addEventListener('input', (e) => {
      const term = e.target.value.toLowerCase().trim();
      renderContacts(allUsers.filter(u => u.username.toLowerCase().includes(term)));
    });
  }

  async function loadPrivateMessages(forceScroll = false) {
    if (!activePeer || !dmChatBox) return;

    try {
      const res = await fetch(`${API_URL}/dm/${encodeURIComponent(currentUser)}/${encodeURIComponent(activePeer)}`);
      if (!res.ok) return;
      const messages = await res.json();

      if (lastDmCount !== null && messages.length > lastDmCount) {
        const newMsgs = messages.slice(lastDmCount);
        const hasIncoming = newMsgs.some(m => m.sender !== currentUser);
        if (hasIncoming) playNotificationSound();
      }
      lastDmCount = messages.length;

      const snapshot = JSON.stringify(messages);
      if (!forceScroll && snapshot === lastDmSnapshot) return;
      lastDmSnapshot = snapshot;

      const distanceFromBottom = dmChatBox.scrollHeight - dmChatBox.scrollTop - dmChatBox.clientHeight;
      const isNearBottom = distanceFromBottom < 100 || forceScroll;
      const previousScrollTop = dmChatBox.scrollTop;

      dmChatBox.innerHTML = '';

      if (messages.length === 0) {
        dmChatBox.innerHTML = `
          <div style="text-align: center; color: var(--text-muted); margin-top: 2rem;">
            Nenhuma mensagem ainda. Diga oi para <strong>${activePeer}</strong>! 👋
          </div>
        `;
        return;
      }

      messages.forEach(msg => {
        const msgDiv = document.createElement('div');
        const isMe = msg.sender === currentUser;
        msgDiv.className = `message ${isMe ? 'sent' : 'received'}`;
        msgDiv.innerHTML = `<span>${msg.content}</span>`;
        dmChatBox.appendChild(msgDiv);
      });

      if (isNearBottom) {
        dmChatBox.scrollTop = dmChatBox.scrollHeight;
        if (dmScrollBottomBtn) dmScrollBottomBtn.style.display = 'none';
      } else {
        dmChatBox.scrollTop = previousScrollTop;
        if (dmScrollBottomBtn) dmScrollBottomBtn.style.display = 'flex';
      }
    } catch (err) {
      console.error('Erro ao carregar DMs:', err);
    }
  }

  if (dmForm) {
    dmForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const content = dmInput?.value.trim();
      if (!content || !activePeer) return;

      try {
        const res = await fetch(`${API_URL}/dm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sender: currentUser,
            receiver: activePeer,
            content
          })
        });

        if (res.ok) {
          if (dmInput) dmInput.value = '';
          await loadPrivateMessages(true);
        }
      } catch (err) {
        console.error('Erro ao enviar DM:', err);
      }
    });
  }

  loadContacts();
});