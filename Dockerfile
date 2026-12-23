FROM node:22-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js ./
COPY lib ./lib
COPY public ./public

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data
ENV SECURE_COOKIES=true

VOLUME ["/app/data"]
EXPOSE 3000

CMD ["npm", "start"]
