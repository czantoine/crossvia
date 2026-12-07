FROM node:20-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runtime

WORKDIR /app
ARG CROSSVIA_VERSION=dev
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=5173 \
    CROSSVIA_DATA_DIR=/data \
    CROSSVIA_VERSION=${CROSSVIA_VERSION}

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/server.js ./server.js
COPY --from=build /app/scripts/next-version-tag.js ./scripts/next-version-tag.js
COPY --from=build /app/dist ./dist
RUN mkdir -p /data && chown node:node /data

USER node
EXPOSE 5173
VOLUME ["/data"]
CMD ["npm", "start"]
