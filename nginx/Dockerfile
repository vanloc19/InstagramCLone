FROM nginx:1.27-alpine

# Only substitute explicit gateway variables so Nginx runtime variables ($host, $remote_addr, etc.) remain untouched
ENV NGINX_ENVSUBST_FILTER="^(PORT|BACKEND_UPSTREAM|BACKEND_HOST|FRONTEND_UPSTREAM|FRONTEND_HOST)$" \
    PORT=10000 \
    BACKEND_UPSTREAM=http://127.0.0.1:5000 \
    BACKEND_HOST=localhost \
    FRONTEND_UPSTREAM=http://127.0.0.1:3000 \
    FRONTEND_HOST=localhost

COPY nginx.conf /etc/nginx/nginx.conf
COPY cloudflare-real-ip.conf /etc/nginx/cloudflare-real-ip.conf
COPY templates/default.conf.template /etc/nginx/templates/default.conf.template

EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:${PORT}/nginx-health || exit 1
