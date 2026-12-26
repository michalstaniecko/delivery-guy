FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build:server

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=2567 WORLD_FOLDER=/app/world
COPY --from=build /app/dist-server ./
COPY --from=build /app/public/assets/world/*.json ./world/
COPY --from=build /app/public/assets/world/maps ./world/maps
# The bundle is an ES module, which Node learns from here.
RUN echo '{"type":"module"}' > package.json
USER node
EXPOSE 2567
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/__healthcheck" || exit 1
# Without a shell or npm in between, Node gets the signal to finish the matches before it stops.
CMD ["node", "main.js"]
