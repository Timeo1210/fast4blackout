# Implémentation — Page "Mes Photos"

> Spec focalisée sur la page "Mes Photos" uniquement.
> Stack : FastAPI (Python) / React 19 + TanStack Router & Query / Supabase (PostgreSQL) / Tailwind CSS 4

---

## 1. Pré-requis base de données

### 1.1 Créer la table `rejected_matches`

```sql
CREATE TABLE public.rejected_matches (
  user_id uuid NOT NULL REFERENCES public.users(id),
  face_id integer NOT NULL REFERENCES public.faces(id),
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, face_id)
);
```

### 1.2 Ajouter `centroid_count` sur la table `users`

```sql
ALTER TABLE users ADD COLUMN centroid_count INTEGER DEFAULT 0;
```

Pour les utilisateurs existants, initialiser à une valeur par défaut (ex: `10`) ou au nombre réel de photos d'onboarding si connu :

```sql
UPDATE users SET centroid_count = 10 WHERE centroid_count = 0;
```

### 1.3 Mettre à jour la vue `valid_user_image_matches`

Remplacer la vue existante pour exclure les matchs rejetés :

```sql
DROP VIEW IF EXISTS valid_user_image_matches;

CREATE VIEW valid_user_image_matches AS
SELECT 
  uf.user_id,
  if_.image_id,
  if_.face_id,
  uf.similarity,
  f.facial_area
FROM images_faces if_
JOIN users_faces uf ON uf.face_id = if_.face_id AND uf.similarity > 0.45
JOIN faces f ON f.id = if_.face_id
WHERE if_.id >= 67094
  AND NOT EXISTS (
    SELECT 1 FROM rejected_matches rm 
    WHERE rm.user_id = uf.user_id AND rm.face_id = if_.face_id
  );
```

---

## 2. Backend — 3 endpoints

### 2.1 `GET /me/photos` — Récupérer mes photos

**Auth :** Requiert un utilisateur authentifié (extraire `user_id` depuis le token Supabase).

**Paramètres query :**

| Param | Type | Default | Description |
|---|---|---|---|
| `period` | `string` (enum) | `all` | Filtre temporel : `week`, `month`, `year`, `all` |

**Query SQL :**

```sql
WITH user_photos AS (
  SELECT DISTINCT ON (v.image_id)
    v.image_id,
    v.face_id,
    v.similarity,
    v.facial_area,
    i.minio_key,
    i.album_id,
    a.name AS album_name,
    a.created_at AS album_date
  FROM valid_user_image_matches v
  JOIN images i ON i.id = v.image_id
  JOIN albums a ON a.id = i.album_id
  WHERE v.user_id = :user_id
  ORDER BY v.image_id, v.similarity DESC  -- déduplique : garde le meilleur match par image
)
SELECT *,
  CASE WHEN similarity > 0.50 THEN 'confirmed' ELSE 'possible' END AS match_tier
FROM user_photos
WHERE (:period = 'all'
  OR (:period = 'week'  AND album_date >= now() - interval '7 days')
  OR (:period = 'month' AND album_date >= now() - interval '1 month')
  OR (:period = 'year'  AND album_date >= now() - interval '1 year')
)
ORDER BY match_tier ASC, album_date DESC, similarity DESC;
```

> Note : `match_tier ASC` place 'confirmed' avant 'possible' (c < p alphabétiquement).

**Réponse :**

```json
{
  "confirmed": [
    {
      "image_id": 123,
      "face_id": 456,
      "similarity": 0.72,
      "facial_area": {"x": 100, "y": 50, "w": 80, "h": 80},
      "minio_key": "albums/42/img_001.jpg",
      "album_id": 42,
      "album_name": "Soirée Ski",
      "album_date": "2026-02-08T00:00:00Z"
    }
  ],
  "possible": [
    {
      "image_id": 789,
      "face_id": 101,
      "similarity": 0.47,
      "facial_area": {"x": 200, "y": 80, "w": 70, "h": 70},
      "minio_key": "albums/42/img_050.jpg",
      "album_id": 42,
      "album_name": "Soirée Ski",
      "album_date": "2026-02-08T00:00:00Z"
    }
  ]
}
```

Le backend sépare les deux listes côté serveur pour simplifier le frontend. Les photos `confirmed` sont triées par `album_date DESC, similarity DESC`. Les photos `possible` sont triées par `similarity DESC` (les plus probables en premier pour faciliter la review).

---

### 2.2 `POST /me/photos/{face_id}/confirm` — Confirmer un match

**Auth :** Requiert utilisateur authentifié.

**Path param :** `face_id` (int) — l'ID du visage à confirmer.

**Logique :**

```python
async def confirm_match(face_id: int, user_id: uuid):
    # 1. Vérifier que ce face_id existe dans users_faces pour cet user
    user_face = await db.fetch_one(
        "SELECT similarity FROM users_faces WHERE user_id = :uid AND face_id = :fid",
        {"uid": user_id, "fid": face_id}
    )
    if not user_face:
        raise HTTPException(404, "Face not found for this user")

    # 2. Récupérer le vecteur du visage
    face = await db.fetch_one(
        "SELECT face_vector FROM faces WHERE id = :fid",
        {"fid": face_id}
    )

    # 3. Récupérer centroïde actuel et count
    user = await db.fetch_one(
        "SELECT face_centroid, centroid_count FROM users WHERE id = :uid",
        {"uid": user_id}
    )

    centroid = np.array(user["face_centroid"])
    n = user["centroid_count"]
    new_vector = np.array(face["face_vector"])

    # 4. Running mean update
    new_centroid = centroid + (new_vector - centroid) / (n + 1)

    # 5. Sauvegarder
    await db.execute(
        """UPDATE users 
           SET face_centroid = :centroid, centroid_count = :count 
           WHERE id = :uid""",
        {"centroid": new_centroid.tolist(), "count": n + 1, "uid": user_id}
    )

    return {"status": "confirmed", "new_centroid_count": n + 1}
```

**Réponse :** `200 OK`

```json
{
  "status": "confirmed",
  "new_centroid_count": 21
}
```

> **Note :** La mise à jour du centroïde ne change pas les similarités déjà stockées dans `users_faces`. Les nouvelles similarités seront recalculées au prochain traitement d'album ou lors d'un batch de recalcul. Ce n'est pas bloquant pour le MVP.

---

### 2.3 `POST /me/photos/{face_id}/reject` — Rejeter un faux positif

**Auth :** Requiert utilisateur authentifié.

**Path param :** `face_id` (int) — l'ID du visage à rejeter.

**Logique :**

```python
async def reject_match(face_id: int, user_id: uuid):
    # 1. Vérifier que ce face_id existe dans users_faces pour cet user
    user_face = await db.fetch_one(
        "SELECT 1 FROM users_faces WHERE user_id = :uid AND face_id = :fid",
        {"uid": user_id, "fid": face_id}
    )
    if not user_face:
        raise HTTPException(404, "Face not found for this user")

    # 2. Insérer dans rejected_matches (ON CONFLICT ignore si déjà rejeté)
    await db.execute(
        """INSERT INTO rejected_matches (user_id, face_id) 
           VALUES (:uid, :fid) 
           ON CONFLICT DO NOTHING""",
        {"uid": user_id, "fid": face_id}
    )

    return {"status": "rejected"}
```

**Réponse :** `200 OK`

```json
{
  "status": "rejected"
}
```

La photo disparaît automatiquement des résultats car la vue `valid_user_image_matches` exclut les `rejected_matches`.

---

## 3. Frontend

### 3.1 Fichiers à créer / modifier

```
apps/frontend/src/
├── routes/
│   └── my-photos.tsx              # CRÉER — nouvelle route TanStack Router
├── components/
│   ├── myPhotosGrid.tsx           # CRÉER — grille principale de photos confirmed
│   ├── possiblePhotosSection.tsx  # CRÉER — section collapsible des photos possibles
│   └── feedbackButtons.tsx        # CRÉER — boutons confirmer/rejeter
├── services/
│   ├── my-photos.api.ts           # CRÉER — appels API
│   ├── my-photos.schema.ts        # CRÉER — schémas Zod
│   └── queries.ts                 # MODIFIER — ajouter les query keys
└── routes/__root.tsx              # MODIFIER — ajouter tab navigation
```

### 3.2 Schémas Zod (`my-photos.schema.ts`)

```typescript
import { z } from "zod";

const PhotoMatchSchema = z.object({
  image_id: z.number(),
  face_id: z.number(),
  similarity: z.number(),
  facial_area: z.object({
    x: z.number(),
    y: z.number(),
    w: z.number(),
    h: z.number(),
  }),
  minio_key: z.string(),
  album_id: z.number(),
  album_name: z.string(),
  album_date: z.string(),
});

export const MyPhotosResponseSchema = z.object({
  confirmed: z.array(PhotoMatchSchema),
  possible: z.array(PhotoMatchSchema),
});

export type PhotoMatch = z.infer<typeof PhotoMatchSchema>;
export type MyPhotosResponse = z.infer<typeof MyPhotosResponseSchema>;

export const PeriodEnum = z.enum(["all", "week", "month", "year"]);
export type Period = z.infer<typeof PeriodEnum>;
```

### 3.3 API calls (`my-photos.api.ts`)

```typescript
import { MyPhotosResponseSchema, type Period } from "./my-photos.schema";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;

export async function fetchMyPhotos(token: string, period: Period = "all") {
  const res = await fetch(`${BACKEND_URL}/me/photos?period=${period}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to fetch photos");
  const data = await res.json();
  return MyPhotosResponseSchema.parse(data);
}

export async function confirmMatch(token: string, faceId: number) {
  const res = await fetch(`${BACKEND_URL}/me/photos/${faceId}/confirm`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to confirm match");
  return res.json();
}

export async function rejectMatch(token: string, faceId: number) {
  const res = await fetch(`${BACKEND_URL}/me/photos/${faceId}/reject`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to reject match");
  return res.json();
}
```

### 3.4 TanStack Query keys (`queries.ts` — à ajouter)

```typescript
import { queryOptions } from "@tanstack/react-query";
import { fetchMyPhotos, type Period } from "./my-photos.api";

export const myPhotosQuery = (token: string, period: Period = "all") =>
  queryOptions({
    queryKey: ["my-photos", period],
    queryFn: () => fetchMyPhotos(token, period),
  });
```

### 3.5 Route (`routes/my-photos.tsx`)

```typescript
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PeriodEnum } from "../services/my-photos.schema";

// Search params validation
const searchSchema = z.object({
  period: PeriodEnum.default("all"),
});

export const Route = createFileRoute("/my-photos")({
  validateSearch: searchSchema,
  // Ajouter beforeLoad guard pour auth (copier le pattern de dashboard.tsx)
  component: MyPhotosPage,
});

function MyPhotosPage() {
  // Voir section 3.7 pour le composant
}
```

### 3.6 Navigation — Modifier `__root.tsx`

Ajouter la navigation 3 tabs. Le layout doit inclure :

```
[Mes photos]       [Mes amis]        [Albums]
 /my-photos         /friends          /dashboard (existant)
```

- Tab "Albums" (`/dashboard`) = page par défaut après login
- Tab "Mes photos" (`/my-photos`) = nouvelle page
- Tab "Mes amis" (`/friends`) = à implémenter plus tard, lien désactivé pour l'instant

Utiliser un composant de navigation bottom-bar (mobile-first) avec Lucide icons :
- `ImageIcon` pour Mes Photos
- `UsersIcon` pour Mes Amis
- `FolderIcon` pour Albums

### 3.7 Composant page `MyPhotosPage`

**Structure du composant :**

```
MyPhotosPage
├── Header : titre + compteur + filtre période (dropdown)
├── MyPhotosGrid : grille de photos confirmed
│   └── PhotoCard (existant, à réutiliser) × N
│       └── petit label album_name en dessous
└── PossiblePhotosSection : section collapsible
    └── PhotoCard × N
        └── FeedbackButtons (✓ Moi / ✗ Pas moi)
```

**Comportement détaillé :**

1. **Header**
   - Titre "Mes Photos" + compteur `(47)` = nombre de photos confirmed
   - Dropdown filtre : Toutes / Cette semaine / Ce mois / Cette année
   - Le filtre modifie le search param `?period=` et refetch la query

2. **Grille principale** (photos confirmed, similarity > 0.50)
   - Grille responsive : 2 colonnes mobile, 3 tablette, 4 desktop
   - Chaque photo montre l'image + le nom de l'album en petit en dessous (texte gris, taille réduite)
   - Tri déjà fait côté serveur : `album_date DESC, similarity DESC`
   - Clic sur photo → naviguer vers la page album : `/albums/${album_id}`
   - Sélection multiple possible (checkbox) pour téléchargement groupé

3. **Section "Photos possibles"** (similarity 0.45–0.50)
   - **Collapsed par défaut** — afficher un bouton/header cliquable :
     `"▶ X photos possibles — L'IA n'est pas sûre que ce soit toi"`
   - Au clic, la section s'expand et montre les photos dans la même grille
   - Tri côté serveur : `similarity DESC` (plus probable en premier)
   - Chaque photo a deux boutons de feedback :
     - `[✓ C'est moi]` → appelle `POST /me/photos/{face_id}/confirm`
     - `[✗ Pas moi]` → appelle `POST /me/photos/{face_id}/reject`

4. **Feedback — Comportement optimistic update**
   - Au clic sur "C'est moi" :
     - Retirer la photo de `possible` et l'ajouter à `confirmed` (optimistic)
     - Appeler `confirmMatch()` en background
     - Toast succès (Sonner) : "Photo confirmée ✓"
     - Si erreur → rollback et toast erreur
   - Au clic sur "Pas moi" :
     - Retirer la photo de `possible` avec animation de disparition
     - Appeler `rejectMatch()` en background
     - Toast : "Photo retirée"
     - Si erreur → rollback et toast erreur

5. **État vide**
   - Si 0 confirmed et 0 possible : afficher un message centré :
     `"Aucune photo de toi pour l'instant. Explore les albums pour découvrir les événements !"`
     + bouton vers `/dashboard`
   - Si 0 confirmed mais N possible : ne montrer que la section possible, auto-expanded

6. **État loading**
   - Skeleton grid (composant existant ou Tailwind `animate-pulse` sur des rectangles)

### 3.8 Presigned URLs

Les photos sont stockées sur MinIO. Le `minio_key` retourné par l'API doit être converti en presigned URL pour l'affichage. Réutiliser le pattern existant dans `minio.api.ts` / `minio.schema.ts`.

Si le système actuel fetch les presigned URLs une par une, envisager un endpoint batch ou passer les URLs directement depuis le backend dans la réponse de `/me/photos`.

---

## 4. Récapitulatif des tâches (dans l'ordre)

### Base de données
- [ ] `CREATE TABLE rejected_matches`
- [ ] `ALTER TABLE users ADD COLUMN centroid_count`
- [ ] `UPDATE users SET centroid_count = 10` (migration initiale)
- [ ] `DROP + CREATE VIEW valid_user_image_matches` (avec exclusion rejected)

### Backend
- [ ] Endpoint `GET /me/photos` avec query SQL + filtre période
- [ ] Endpoint `POST /me/photos/{face_id}/confirm` avec running mean
- [ ] Endpoint `POST /me/photos/{face_id}/reject` avec insert rejected

### Frontend
- [ ] Schéma Zod + API calls (`my-photos.schema.ts`, `my-photos.api.ts`)
- [ ] Query TanStack dans `queries.ts`
- [ ] Route `/my-photos` (`routes/my-photos.tsx`)
- [ ] Composant `MyPhotosGrid` (grille photos confirmed)
- [ ] Composant `PossiblePhotosSection` (section collapsible)
- [ ] Composant `FeedbackButtons` (confirmer/rejeter avec optimistic update)
- [ ] Modifier `__root.tsx` : navigation 3 tabs (bottom bar)
- [ ] Gestion presigned URLs (réutiliser pattern existant)
