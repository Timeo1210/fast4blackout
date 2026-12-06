# ==========================================
# Stage 1: Base
# Set up Node.js and pnpm environment
# ==========================================
FROM node:22-alpine AS base

# Pin pnpm to v10: the lockfile is lockfileVersion 9.0, and unpinned corepack now pulls
# pnpm 12, which fails the install on dependency build scripts (ERR_PNPM_IGNORED_BUILDS).
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm install -g pnpm@10 && pnpm --version

# Set the working directory to /app for all subsequent stages
WORKDIR /app

# ==========================================
# Stage 2: Dependencies (deps)
# Install dependencies using cache
# ==========================================
FROM base AS deps

# 1. Copy root workspace configurations
# These are required to resolve the lockfile correctly
COPY pnpm-lock.yaml pnpm-workspace.yaml* ./

# 2. Copy the specific package.json for the frontend application
# maintaining the directory structure
COPY apps/frontend/package.json ./apps/frontend/package.json

# 3. (Optional) Copy shared packages if necessary
# If your frontend depends on local packages (e.g., packages/ui),
# uncomment the following line and adjust the path:
# COPY packages/ui/package.json ./packages/ui/package.json

# 4. Install dependencies
# --mount=type=cache: Caches the pnpm store to speed up subsequent builds
# --frozen-lockfile: Ensures strict adherence to the lockfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

# ==========================================
# Stage 3: Build
# Compile the application
# ==========================================
FROM base AS build

# 1. Copy node_modules from the deps stage
# We must use the absolute path /app/... because WORKDIR is set to /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/frontend/node_modules ./apps/frontend/node_modules

# 2. Copy workspace configuration files again for the build context
COPY pnpm-workspace.yaml* ./

# 3. Copy the application source code (Whitelist approach)
# Only copy the specific folder for the frontend to keep the context clean
COPY apps/frontend ./apps/frontend

# 4. (Optional) Copy shared packages source code
# If you uncommented the package.json copy in the deps stage,
# you must copy the source code here as well:
# COPY packages/ui ./packages/ui

# 5. Build the application
# We switch context to the frontend directory to run the build script
WORKDIR /app/apps/frontend
RUN pnpm build

# ==========================================
# Stage 4: Runtime
# Create the final minimal production image
# ==========================================
FROM node:22-alpine AS runtime

WORKDIR /app

# Security: Run as a non-root user
USER node

# 1. Copy the build output
# TanStack Start / Nitro generates a standalone .output folder
# We copy it from the build stage (path: /app/apps/frontend/.output)
COPY --from=build --chown=node:node /app/apps/frontend/.output ./.output

# 2. Set environment variables
ENV NODE_ENV=production
ENV PORT=3003

# 3. Expose the port
EXPOSE 3003

# 4. Start the server
CMD ["node", ".output/server/index.mjs"]