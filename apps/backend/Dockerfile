# 1) Stage pour récupérer le binaire uv (C'est parfait, on garde)
FROM ghcr.io/astral-sh/uv:latest AS uv-binary

# 2) Image runtime Python
FROM python:3.12-slim

# Optimisations Python standard
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
# Indique à uv de compiler le bytecode pour un démarrage plus rapide
ENV UV_COMPILE_BYTECODE=1 
# Indique à uv où placer le venv (optionnel mais explicite)
ENV UV_PROJECT_ENVIRONMENT="/app/.venv"
# Force uv à copier les fichiers au lieu de hardlinker
ENV UV_LINK_MODE=copy

WORKDIR /app

# Dépendances système + Chrome pour le scraper
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libgl1 \
    libglib2.0-0 \
    wget \
    gnupg \
    && wget -q -O - https://dl.google.com/linux/linux_signing_key.pub | gpg --dearmor -o /usr/share/keyrings/google-chrome.gpg \
    && echo "deb [arch=amd64 signed-by=/usr/share/keyrings/google-chrome.gpg] http://dl.google.com/linux/chrome/deb/ stable main" > /etc/apt/sources.list.d/google-chrome.list \
    && apt-get update && apt-get install -y --no-install-recommends \
    google-chrome-stable \
    && rm -rf /var/lib/apt/lists/*

# Copie des binaires uv (Ta méthode est la bonne)
COPY --from=uv-binary /uv /uvx /bin/

# Copie des fichiers de définition
COPY pyproject.toml uv.lock* ./

# 1. Utilisation du cache Docker (--mount) pour ne pas retélécharger si le lock ne change pas
# 2. Installation des dépendances
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev

# On ajoute le venv au PATH. 
# Ainsi, on peut appeler "uvicorn" ou "python" directement sans préfixe "uv run".
ENV PATH="/app/.venv/bin:$PATH"

# Copie du code source
COPY . .

# Pre-download chromedriver at build time with correct permissions
RUN python -c "from selenium import webdriver; o = webdriver.ChromeOptions(); o.add_argument('--headless=new'); o.add_argument('--no-sandbox'); d = webdriver.Chrome(options=o); d.quit()" \
    && chmod -R 755 /root/.cache/selenium/

# Création du dossier logs (sera monté comme volume en production)
RUN mkdir -p /app/logs

EXPOSE 4004

# On lance uvicorn directement (plus propre que "uv run uvicorn")
CMD ["uvicorn", "app.server:app", "--host", "0.0.0.0", "--port", "4004"]