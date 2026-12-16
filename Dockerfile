# Valombre v4 — image Docker du serveur (comptes, sauvegardes, Stripe test).
# Construction : docker build -t valombre .
# Lancement  : docker run -d --name valombre -p 8130:8130 \
#                -v valombre-data:/data \
#                -e COOKIE_SECURE=0 \
#                -e STRIPE_SECRET_KEY=sk_test_... \
#                -e STRIPE_WEBHOOK_SECRET=whsec_... \
#                valombre
# Les cles Stripe restent en variables d'environnement, jamais dans l'image.
# Sans cles Stripe, le serveur demarre en mode degrade (paiements 503).
FROM node:24-slim

WORKDIR /app
COPY server/package.json ./server/
COPY server/ ./server/
COPY src/ ./src/
COPY css/ ./css/
COPY index.html build.js ./

# Version en un seul fichier, servie par le serveur sur GET /.
RUN node build.js

ENV NODE_ENV=production
ENV PORT=8130
ENV HOST=0.0.0.0
ENV DB_PATH=/data/valombre.db
ENV COOKIE_SECURE=0
ENV GAME_URL=

VOLUME /data
EXPOSE 8130
CMD ["node", "server/index.js"]
