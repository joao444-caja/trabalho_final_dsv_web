const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(cors());

const isLocalDb =
  process.env.DATABASE_URL?.includes('localhost') ||
  process.env.DATABASE_URL?.includes('@db:');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocalDb ? false : { rejectUnauthorized: false }
});

const initDb = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        password TEXT NOT NULL,
        bio TEXT DEFAULT 'Olá! Estou usando o Ping.',
        avatar_color VARCHAR(20) DEFAULT '#0084ff',
        avatar_url TEXT DEFAULT ''
      );
    `);

    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT 'Olá! Estou usando o Ping.';`);
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_color VARCHAR(20) DEFAULT '#0084ff';`);
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) NOT NULL,
        content TEXT NOT NULL,
        sender VARCHAR(255) NOT NULL
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS private_messages (
        id SERIAL PRIMARY KEY,
        sender VARCHAR(255) NOT NULL,
        receiver VARCHAR(255) NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Garante modelagem relacional com Chaves Estrangeiras (FOREIGN KEY) e integridade referencial
    await pool.query(`
      DO $$
      BEGIN
        DELETE FROM messages WHERE username NOT IN (SELECT username FROM users);
        DELETE FROM private_messages
        WHERE sender NOT IN (SELECT username FROM users)
           OR receiver NOT IN (SELECT username FROM users);

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_messages_user') THEN
          ALTER TABLE messages
          ADD CONSTRAINT fk_messages_user
          FOREIGN KEY (username) REFERENCES users(username)
          ON UPDATE CASCADE ON DELETE CASCADE;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_dm_sender') THEN
          ALTER TABLE private_messages
          ADD CONSTRAINT fk_dm_sender
          FOREIGN KEY (sender) REFERENCES users(username)
          ON UPDATE CASCADE ON DELETE CASCADE;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_dm_receiver') THEN
          ALTER TABLE private_messages
          ADD CONSTRAINT fk_dm_receiver
          FOREIGN KEY (receiver) REFERENCES users(username)
          ON UPDATE CASCADE ON DELETE CASCADE;
        END IF;
      END $$;
    `);

    console.log('Tabelas e chaves estrangeiras sincronizadas no PostgreSQL.');
  } catch (err) {
    console.error('Erro ao inicializar tabelas:', err.message);
  }
};
initDb();

// Autenticação
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Preencha todos os campos.' });

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO users (username, password) VALUES ($1, $2)', [username, hashedPassword]);
    res.status(201).json({ message: 'Usuário cadastrado com sucesso!' });
  } catch (err) {
    res.status(400).json({ error: 'Usuário já existe.' });
  }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    const user = result.rows[0];

    if (!user) return res.status(400).json({ error: 'Usuário não encontrado.' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Senha incorreta.' });

    res.json({
      message: 'Login OK!',
      username: user.username,
      bio: user.bio,
      avatar_color: user.avatar_color,
      avatar_url: user.avatar_url
    });
  } catch (err) {
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

// Listar e pesquisar usuários cadastrados
app.get('/api/users', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, username, bio, avatar_color, avatar_url FROM users ORDER BY username ASC'
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao carregar usuários.' });
  }
});

// Atualizar perfil do próprio usuário (nome, bio, foto e cor)
app.put('/api/users/profile', async (req, res) => {
  const { currentUsername, newUsername, bio, avatar_url, avatar_color } = req.body;

  if (!currentUsername || !newUsername || newUsername.trim() === '') {
    return res.status(400).json({ error: 'O nome de usuário não pode ficar vazio.' });
  }

  const cleanNewUsername = newUsername.trim();
  const cleanBio = (bio || '').trim();
  const cleanAvatarUrl = (avatar_url || '').trim();
  const cleanAvatarColor = avatar_color || '#3b82f6';

  try {
    if (cleanNewUsername.toLowerCase() !== currentUsername.toLowerCase()) {
      const existing = await pool.query(
        'SELECT id FROM users WHERE LOWER(username) = LOWER($1)',
        [cleanNewUsername]
      );
      if (existing.rows.length > 0) {
        return res.status(400).json({ error: 'Este nome de usuário já está em uso.' });
      }
    }

    // O ON UPDATE CASCADE nas Foreign Keys propaga automaticamente o novo username para messages e private_messages
    const result = await pool.query(
      `UPDATE users 
       SET username = $1, bio = $2, avatar_url = $3, avatar_color = $4 
       WHERE username = $5 
       RETURNING id, username, bio, avatar_url, avatar_color`,
      [cleanNewUsername, cleanBio, cleanAvatarUrl, cleanAvatarColor, currentUsername]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    if (cleanNewUsername !== currentUsername) {
      await pool.query(
        'UPDATE messages SET sender = $1 WHERE username = $1',
        [cleanNewUsername]
      );
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao atualizar perfil:', err);
    res.status(500).json({ error: 'Erro interno ao salvar perfil.' });
  }
});

// Mensagens Públicas
app.get('/api/messages', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM messages ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao carregar mensagens.' });
  }
});

app.post('/api/messages', async (req, res) => {
  const { username, content, sender } = req.body;
  
  if (!username || !content) {
    return res.status(400).json({ error: 'Nome de usuário e conteúdo são obrigatórios.' });
  }

  const msgSender = sender || username;

  try {
    const result = await pool.query(
      'INSERT INTO messages (username, content, sender) VALUES ($1, $2, $3) RETURNING id',
      [username, content, msgSender]
    );
    res.status(201).json({ id: result.rows[0].id, username, content, sender: msgSender });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao salvar mensagem.' });
  }
});

app.delete('/api/messages', async (req, res) => {
  try {
    await pool.query('DELETE FROM messages');
    res.json({ message: 'Histórico apagado.' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao limpar histórico.' });
  }
});

// Mensagens Privadas (DM 1-a-1)
app.get('/api/dm/:user1/:user2', async (req, res) => {
  const { user1, user2 } = req.params;
  try {
    const result = await pool.query(
      `SELECT id, sender, receiver, content, created_at
       FROM private_messages
       WHERE (sender = $1 AND receiver = $2)
          OR (sender = $2 AND receiver = $1)
       ORDER BY id ASC`,
      [user1, user2]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Erro ao buscar DMs:', err);
    res.status(500).json({ error: 'Erro ao carregar mensagens privadas.' });
  }
});

app.post('/api/dm', async (req, res) => {
  const { sender, receiver, content } = req.body;
  if (!sender || !receiver || !content) {
    return res.status(400).json({ error: 'Remetente, destinatário e mensagem são obrigatórios.' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO private_messages (sender, receiver, content)
       VALUES ($1, $2, $3)
       RETURNING id, sender, receiver, content, created_at`,
      [sender, receiver, content]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Erro ao enviar DM:', err);
    res.status(500).json({ error: 'Erro ao enviar mensagem privada.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));