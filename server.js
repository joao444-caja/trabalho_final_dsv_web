const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(cors());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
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
    console.log('Tabelas sincronizadas no PostgreSQL.');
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

// Mensagens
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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));