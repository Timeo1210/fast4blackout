import logging
import logging.handlers
import os
from datetime import datetime
from pathlib import Path

def setup_logging():
    is_production = os.environ.get('ENV', 'dev').lower() in ['production', 'prod']
    # file_log_level = logging.WARNING if is_production else logging.DEBUG
    # console_log_level = logging.WARNING if is_production else logging.INFO
    file_log_level = logging.DEBUG
    console_log_level = logging.INFO
    formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')

    logger = logging.getLogger()
    logger.setLevel(file_log_level)

    # Remove existing handlers
    if logger.hasHandlers():
        logger.handlers.clear()

    # File handler configuration
    if is_production:
        # En production: fichier avec timestamp dans /app/logs (volume monté)
        logs_dir = Path('/app/logs')
        logs_dir.mkdir(parents=True, exist_ok=True)
        timestamp = datetime.now().strftime('%Y-%m-%d_%H-%M-%S')
        log_file = logs_dir / f'{timestamp}.log'
        file_handler = logging.FileHandler(log_file)
    else:
        # En développement: fichier rotatif simple
        log_file = 'development.log'
        file_handler = logging.handlers.RotatingFileHandler(
            log_file,
            maxBytes=1024 * 1024,  # 1MB
        )
    file_handler.setLevel(file_log_level)
    file_handler.setFormatter(formatter)
    logger.addHandler(file_handler)
    
    # Console handler configuration
    console_handler = logging.StreamHandler()
    console_handler.setLevel(console_log_level)
    console_handler.setFormatter(formatter)
    logger.addHandler(console_handler)

    # Reduce some loggers verbosity
    logging.getLogger('hpack').setLevel(logging.INFO)
    logging.getLogger('httpcore').setLevel(logging.INFO)
    logging.getLogger('urllib3').setLevel(logging.ERROR)
    logging.getLogger('httpx').setLevel(logging.WARNING)
    logging.getLogger('selenium').setLevel(logging.INFO)
    logging.getLogger('h5py').setLevel(logging.INFO)
    logging.getLogger('botocore').setLevel(logging.INFO)

    logger.propagate = False  # Prevent log messages from propagating to the root logger

    return logger
