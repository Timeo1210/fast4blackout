# Plan d'implémentation - Feature "Add Album with MinIO"

## Résumé
Nouvelle route `POST /api/add-album-with-minio` qui automatise le pipeline complet : scraping Facebook → insertion en DB → upload vers MinIO (avec retry) → mise à jour des `minio_key` → traitement des visages via MinIO. Remplace les scripts manuels `to_add/minio_loader.py` et `to_add/albumDownloader.py`.

---

## 🔧 Contexte

L'ancienne route `/add-album-with-process` ne stocke pas les images dans MinIO. Les scripts dans `to_add/` montraient le workflow manuel :
1. Scraper l'album Facebook
2. Insérer l'album et les images en DB
3. Uploader chaque image vers MinIO
4. Mettre à jour le champ `minio_key` de chaque image
5. Lancer le traitement des visages depuis MinIO

Cette nouvelle route automatise tout en une seule requête API.

---

## 📁 Fichiers à modifier

| Fichier | Changement |
|---------|------------|
| `apps/backend/app/core/services/minio.py` | Ajouter `upload_image_to_minio()` |
| `apps/backend/app/core/services/db.py` | Ajouter `batch_update_images_minio_keys()` |
| `apps/backend/app/core/services/jobs.py` | Ajouter `add_album_with_minio()` |
| `apps/backend/app/api/utils_router.py` | Ajouter la route `POST /add-album-with-minio` |

---

## 📝 Implémentation détaillée

### 1. `minio.py` — `upload_image_to_minio()`

Nouvelle fonction async qui upload les bytes d'une image vers MinIO avec retry sur erreur transitoire.

- **Format de clé** : `{album_id}/{idx:04d}_{uuid4().hex}.jpg` (ex: `195/0042_82ccd2a7...jpg`)
- **Retry** : `BotoCoreError` / `ClientError` → backoff exponentiel 1s, 2s, 4s (3 tentatives max)
- **Retourne** : le `minio_key` (string)
- `put_object` est synchrone (boto3) → wrappé dans `run_in_threadpool`

### 2. `db.py` — `batch_update_images_minio_keys()`

Batch upsert de la liste `[{id, minio_key}, ...]` en une seule requête Supabase.

### 3. `jobs.py` — `add_album_with_minio()`

Fonction d'orchestration avec logging `INFO` à chaque étape :

```
Étape 1 → Insérer l'album en DB (insert_album)
Étape 2 → Scraper les URLs d'images Facebook (get_imgs_from_albums_async)
Étape 3 → Insérer les images en DB (batch_insert_album_imgs)
Étape 4 → Pour chaque image :
           - Télécharger le contenu (get_content_from_img_url, déjà avec retry)
           - Uploader vers MinIO (upload_image_to_minio, retry intégré)
           - Accumuler {id, minio_key}
Étape 5 → Mettre à jour tous les minio_key en batch (batch_update_images_minio_keys)
Étape 6 → Traiter les visages (process_album_imgs, use_minio=True)
```

**Ordre des images** : après `batch_insert_album_imgs`, les images retournées sont triées par `id` (ordre d'insertion = ordre du scraper) pour garantir la correspondance avec `album_imgs_url`.

### 4. `utils_router.py` — `POST /add-album-with-minio`

- **Méthode** : POST (et non GET) car l'URL Facebook peut être longue
- **Body JSON** (Pydantic) :
  ```json
  {
    "name": "Nom de l'album",
    "facebook_url": "https://www.facebook.com/media/set/?set=...&type=3"
  }
  ```
- **Authentification** : `dependencies=[Depends(require_token)]` (Bearer token)
- **Réponse** :
  ```json
  {
    "success": true,
    "message": "Album 'Nom' added, uploaded to MinIO, and processed.",
    "data": { /* album object */ }
  }
  ```

---

## 🔄 Pipeline complet

```
POST /api/add-album-with-minio
        │
        ▼
  insert_album()          → albums table (id, name, album_url)
        │
        ▼
  get_imgs_from_albums_async()  → URLs des images Facebook
        │
        ▼
  batch_insert_album_imgs()     → images table (id, album_id, image_url)
        │
        ▼
  Pour chaque image:
    get_content_from_img_url()  → bytes (retry httpx)
    upload_image_to_minio()     → minio_key (retry boto3)
        │
        ▼
  batch_update_images_minio_keys()  → UPDATE images SET minio_key=...
        │
        ▼
  process_album_imgs(use_minio=True)
    └── process_image(use_minio=True)
          ├── generate_presigned_url_from_minio_key()
          ├── process_face_image_async()
          └── upsert_faces() + upsert_images_faces()
```

---

## 📦 Patterns réutilisés

| Pattern | Fichier source |
|---------|----------------|
| Retry httpx (images) | `scrapper.py` → `get_content_from_img_url()` |
| Retry boto3 (MinIO) | `to_add/minio_loader.py` (inspiré) |
| Ordre par id | `to_add/minio_loader.py` → `update_minio_keys_for_album()` |
| Clé MinIO format | `to_add/albumDownloader.py` → `f"{album_id}/{idx:04d}_{uuid}.jpg"` |
| process_album_imgs | `jobs.py` (inchangé, use_minio=True) |
| require_token | `auth_dep.py` |

---

## ✅ Ordre d'implémentation

1. `minio.py` — `upload_image_to_minio()`
2. `db.py` — `batch_update_images_minio_keys()`
3. `jobs.py` — `add_album_with_minio()`
4. `utils_router.py` — route `POST /add-album-with-minio`

---

## 🧪 Vérification

1. **Appel API** : `POST /api/add-album-with-minio` avec header `Authorization: Bearer <token>` et body `{"name": "Test", "facebook_url": "https://..."}`
2. **Logs** : vérifier les étapes INFO dans les logs (album créé, N images trouvées, upload image X/N, minio_key mis à jour, traitement visages)
3. **Supabase** : table `albums` → nouvelle ligne ; table `images` → lignes avec `minio_key` renseigné
4. **MinIO** : bucket `fast4blackout-albums` → objets sous `{album_id}/`
5. **Visages** : `images.face_count` renseigné ; tables `faces` et `images_faces` peuplées
