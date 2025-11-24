# ... (Stage 1: Base & Deps inchangés) ...
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml* ./

FROM base AS deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

# ---------- 3) Build (C'est ici que ça se joue) ----------
FROM base AS build

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# 1. DÉCLARATION : On dit à Docker "Attends-toi à recevoir ces arguments"
# ARG VITE_PUBLIC_API_URL
# ARG VITE_AUTRE_VAR

# 2. RELAIS : On transforme l'argument en variable d'environnement pour que Vite la voie
# ENV VITE_PUBLIC_API_URL=$VITE_PUBLIC_API_URL
# ENV VITE_AUTRE_VAR=$VITE_AUTRE_VAR

# Maintenant, quand pnpm build tourne, il voit les variables !
RUN pnpm build

# ---------- 4) Runtime ----------
FROM node:22-alpine AS runtime
WORKDIR /app
USER node
COPY --from=build --chown=node:node /app/.output ./.output

ENV NODE_ENV=production
ENV PORT=3003
EXPOSE 3003

# Pour le runtime server-side, pas besoin d'ARG, 
# Dokploy injectera les variables standard directement ici.
CMD ["node", ".output/server/index.mjs"]