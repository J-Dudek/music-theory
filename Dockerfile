# Image de l'application : build avec Node, puis service statique par nginx sans droits root.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY deploiement/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploiement/en-tetes-securite.conf /etc/nginx/en-tetes-securite.conf
COPY --from=build /app/dist/solfa/browser /usr/share/nginx/html
EXPOSE 8080
