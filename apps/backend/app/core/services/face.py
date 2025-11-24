from app.config.env_config import config
import cv2
import numpy as np
from deepface import DeepFace
import logging
from anyio import to_process
import time

logger = logging.getLogger(__name__)

def resize_image_if_needed(image: np.ndarray, max_dimension: int = 1280) -> tuple[np.ndarray, float]:
    """
    Redimensionne l'image si l'un de ses côtés dépasse max_dimension.
    Retourne l'image redimensionnée et le facteur d'échelle (pour remettre les bbox à l'échelle si besoin).
    """
    height, width = image.shape[:2]
    
    # Si l'image est déjà assez petite, on ne touche à rien
    if max(height, width) <= max_dimension:
        return image, 1.0

    # Calcul du ratio de redimensionnement
    scale = max_dimension / max(height, width)
    new_width = int(width * scale)
    new_height = int(height * scale)

    # INTER_AREA est la meilleure méthode pour le downsampling (réduction)
    resized_image = cv2.resize(image, (new_width, new_height), interpolation=cv2.INTER_AREA)
    
    logger.debug(f"Image resized from {width}x{height} to {new_width}x{new_height} (Scale: {scale:.2f})")
    
    return resized_image, scale

def process_face_image(image_content: bytes, optimize: bool = False):
    try:
        # Decode the image
        image_decoded = cv2.imdecode(np.frombuffer(image_content, np.uint8), cv2.IMREAD_COLOR)
        # image = cv2.cvtColor(image_decoded, cv2.COLOR_BGR2RGB) # Convert the image from BGR to RGB
        if optimize:
            image_processed, scale_factor = resize_image_if_needed(image_decoded, max_dimension=1024)
            image = image_processed
        else:
            image = image_decoded

        start = time.perf_counter()
        representations = DeepFace.represent(img_path=image, model_name=config.DEEPFACE_MODEL, detector_backend=config.DEEPFACE_DETECTOR_BACKEND, enforce_detection=False)
        end = time.perf_counter()
        logger.info(f"DeepFace representation computed in {end - start:.3f} seconds")
        
        faces = []
        for representation in representations:
            if representation['face_confidence'] < 0.5:
                logger.debug(f"Low face confidence ({representation['face_confidence']})")
                continue
            face_model = {
                'face_vector': representation['embedding'],
                'facial_area': {
                    'x': representation['facial_area']['x'],
                    'y': representation['facial_area']['y'],
                    'w': representation['facial_area']['w'],
                    'h': representation['facial_area']['h'],
                }
            }

            faces.append(face_model)

        return faces
    except Exception as e:
        logger.error(f"Error processing face image: {e}", exc_info=True)
        return []
    
async def process_face_image_async(image_content: bytes, optimize: bool = False):
    return await to_process.run_sync(process_face_image, image_content, optimize, cancellable=True)