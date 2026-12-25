# Stage 1: build TypeScript, cần đủ công cụ
FROM node:24-alpine AS build
WORKDIR /app
# Chép file khai báo thư viện trước, để chỉ sửa code thì bước cài lấy từ cache
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# Stage 2: chỉ cài thư viện cần lúc chạy
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Stage 3: image cuối, không có TypeScript, ESLint hay source code
FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
# Cần cho lệnh migrate, chạy bằng chính image này
COPY migrations ./migrations
# UID của user "node". Ghi dạng số để Kubernetes kiểm tra được là không phải root
USER 1000
EXPOSE 8080
# Exec form: node là PID 1 nên nhận được SIGTERM
CMD ["node", "dist/index.js"]
