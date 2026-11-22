FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node . .
RUN mkdir -p /app/logs /app/uploads && chown -R node:node /app

USER node
EXPOSE 8080

CMD ["npm", "start"]