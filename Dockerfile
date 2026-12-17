FROM node:24-bookworm-slim
WORKDIR /app
COPY server.js package.json ./
COPY public ./public
RUN mkdir /data && chown node:node /data
USER node
ENV DATA_DIR=/data HOST=0.0.0.0
EXPOSE 8080
CMD ["node","server.js"]
