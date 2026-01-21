import logging
import logging.handlers
import os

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
    log_file = 'production.log' if is_production else 'development.log'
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
