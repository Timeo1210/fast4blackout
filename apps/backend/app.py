import os

import uvicorn

from app.config.env_config import config
from app.config.logging_config import setup_logging

# Setup logging
logger = setup_logging()

def main():
  os.environ["ENV"] = config.ENV
  os.environ["DEBUG"] = str(config.DEBUG)
  logger.info(f"Starting Fast4Blackout in {config.ENV} mode on {config.APP_HOST}:{config.APP_PORT}")
  uvicorn.run(
    app="app.server:app",
    host=config.APP_HOST,
    port=config.APP_PORT,
    reload=True if config.ENV == "development" else False,
  )

if __name__ == "__main__":
  main()