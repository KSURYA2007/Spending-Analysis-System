FROM node:20-alpine AS backend

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node src ./src

USER node

EXPOSE 3000

CMD ["node", "src/server.js"]

FROM nginx:stable-alpine AS frontend

COPY . /usr/share/nginx/html

EXPOSE 80
