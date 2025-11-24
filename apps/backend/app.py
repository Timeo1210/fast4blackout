import os

import uvicorn

from app.config.env_config import config

def main():
  os.environ["ENV"] = config.ENV
  os.environ["DEBUG"] = str(config.DEBUG)
  print(f"Starting Fast4Blackout in {config.ENV} mode on {config.APP_HOST}:{config.APP_PORT}")
  uvicorn.run(
    app="app.server:app",
    host=config.APP_HOST,
    port=config.APP_PORT,
    reload=True if config.ENV == "development" else False,
  )

if __name__ == "__main__":
  main()