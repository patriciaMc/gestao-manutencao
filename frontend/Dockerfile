# Frontend React servido como arquivos estáticos via nginx
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
ARG VITE_POWERBI_PATRIMONIO_URL=
ENV VITE_POWERBI_PATRIMONIO_URL=$VITE_POWERBI_PATRIMONIO_URL
ARG VITE_POWERBI_CIVIL_URL=
ENV VITE_POWERBI_CIVIL_URL=$VITE_POWERBI_CIVIL_URL
ARG VITE_POWERBI_EQUIPAMENTOS_URL=
ENV VITE_POWERBI_EQUIPAMENTOS_URL=$VITE_POWERBI_EQUIPAMENTOS_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.inc /etc/nginx/security-headers.inc
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
