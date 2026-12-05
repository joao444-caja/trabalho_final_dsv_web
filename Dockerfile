# Usa a imagem oficial leve do Node.js 20
FROM node:20-alpine

# Define o diretório de trabalho dentro do contêiner
WORKDIR /app

# Copia os arquivos de dependências primeiro (aproveita cache do Docker)
COPY package*.json ./

# Instala apenas as dependências de produção
RUN npm install --omit=dev

# Copia o restante do código da API
COPY . .

# Expõe a porta padrão do Express
EXPOSE 3000

# Comando para iniciar o servidor
CMD ["node", "server.js"]