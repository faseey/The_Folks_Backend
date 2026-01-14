
FROM node:20-slim AS builder

WORKDIR /app
# Install OpenSSL
RUN apt-get update -y && apt-get install -y openssl libssl-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy package files and install all dependencies (including dev)
COPY package.json package-lock.json ./
RUN npm install

# Copy source code and Prisma folder
COPY src/ ./src/
COPY prisma/ ./prisma/

# Generate Prisma client
RUN npx prisma generate


# Set production environment
ENV NODE_ENV=production


# Expose app port
EXPOSE 3000

# Start command
CMD ["node", "src/server.js"]
