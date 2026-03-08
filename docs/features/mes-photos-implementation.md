# Implémentation — Page "Mes Photos"

> Spec focalisée sur la page "Mes Photos" uniquement.
> Stack : FastAPI (Python) / React 19 + TanStack Router & Query / Supabase (PostgreSQL) / Tailwind CSS 4

---

## 1. Pré-requis base de données

Deja fais me je donne pour le context

### 1.1 Créer la table `rejected_matches`

```sql
CREATE TABLE public.rejected_face_matches (
  user_id uuid NOT NULL REFERENCES public.users(id),
  face_id integer NOT NULL REFERENCES public.faces(id),
  similarity float NOT NULL, -- score cosine pour traçabilité
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, face_id)
);

-- Index pour accélérer les vérifications lors des INSERT futurs
CREATE INDEX idx_rejected_matches_user ON public.rejected_face_matches(user_id);
```

### 1.2 Ajouter `centroid_count` sur la table `users`

```sql
ALTER TABLE users ADD COLUMN centroid_count INTEGER DEFAULT 0;
```

Pour les utilisateurs existants, initialiser à une valeur par défaut (ex: `10`) ou au nombre réel de photos d'onboarding si connu :

```sql
UPDATE users SET centroid_count = 10 WHERE centroid_count = 0;
```

---

## 2. Backend — 3 endpoints

Les backend est a faire dans la partie frontend dans la partie services avec des createServerFn.
Les routes ne sont juste la un titre indicatifs
Cette section backend na rien avoir avec le dossier backend et mon serveur backend.
Cela est juste le backend de mon frontend avec tanstack Start

### 2.1 Récupérer mes photos

**Auth :** Requiert un utilisateur authentifié (extraire `user_id` depuis le token Supabase).

**Paramètres query :**

| Param | Type | Default | Description |
|---|---|---|---|
| `period` | `string` (enum) | `all` | Filtre temporel : `week`, `month`, `all` |

**Query SQL :**

```sql
CREATE OR REPLACE FUNCTION get_user_images(
  p_user_id uuid, 
  p_period text DEFAULT 'all',
  p_limit int DEFAULT 50, 
  p_offset int DEFAULT 0
)
RETURNS json
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_date_threshold timestamptz;
  result json;
BEGIN
  -- 1. Calcul de la date limite en fonction de la période
  v_date_threshold := CASE 
    WHEN p_period = 'week'  THEN now() - interval '7 days'
    WHEN p_period = 'month' THEN now() - interval '1 month'
    WHEN p_period = 'year'  THEN now() - interval '1 year'
    ELSE '1970-01-01'::timestamptz -- 'all'
  END;

  -- 2. La requête principale
  WITH filtered_photos AS (
    SELECT DISTINCT ON (v.image_id) -- On garde le meilleur visage par photo
      v.image_id,
      v.face_id,
      v.similarity,
      v.facial_area,
      i.minio_key,
      i.album_id,
      a.name AS album_name,
      a.created_at AS album_date,
      -- Définition du Tier
      CASE WHEN v.similarity > 0.50 THEN 'confirmed' ELSE 'possible' END AS match_tier
    FROM valid_user_image_matches v -- Utilise ta vue optimisée (sans les rejets)
    JOIN images i ON i.id = v.image_id
    JOIN albums a ON a.id = i.album_id
    WHERE v.user_id = p_user_id
      AND a.created_at >= v_date_threshold -- ⚡️ Optimisation : Filtre tôt via l'index de albums
    ORDER BY v.image_id, v.similarity DESC
  ),
  sorted_photos AS (
    SELECT * FROM filtered_photos
    ORDER BY 
      match_tier ASC, -- 'confirmed' d'abord
      -- ⚡️ TRI HYBRIDE :
      -- Si confirmed : on trie par date (récent en premier)
      -- Si possible  : on trie par score (le plus ressemblant en premier)
      CASE WHEN match_tier = 'confirmed' THEN extract(epoch FROM album_date) ELSE similarity * 1000000 END DESC
    LIMIT p_limit OFFSET p_offset
  )
  SELECT json_build_object(
    'confirmed', COALESCE((
      SELECT json_agg(row_to_json(sp.*)) 
      FROM sorted_photos sp WHERE match_tier = 'confirmed'
    ), '[]'::json),
    'possible', COALESCE((
      SELECT json_agg(row_to_json(sp.*)) 
      FROM sorted_photos sp WHERE match_tier = 'possible'
    ), '[]'::json)
  ) INTO result;

  RETURN result;
END;
$$;
```
> Note : `match_tier ASC` place 'confirmed' avant 'possible' (c < p alphabétiquement).

**Réponse :**


Le backend sépare les deux listes côté serveur pour simplifier le frontend. Les photos `confirmed` sont triées par `album_date DESC, similarity DESC`. Les photos `possible` sont triées par `similarity DESC` (les plus probables en premier pour faciliter la review).
Il y a une pagination, 50 par page

---

### 2.2 Accepter une face

**Auth :** Requiert utilisateur authentifié.

**Path param :** `face_id` (int) — l'ID du visage à confirmer.

**Logique :**

```sql
CREATE OR REPLACE FUNCTION confirm_face_match(p_user_id uuid, p_face_id integer)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_vector vector;
  v_face_vector vector;
  v_new_centroid vector;
  v_old_count integer;
  v_new_count integer;
  v_new_similarity float;
BEGIN
  -- 1. Récupérer le vecteur du nouveau visage
  SELECT face_vector INTO v_face_vector 
  FROM faces WHERE id = p_face_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Face ID % introuvable', p_face_id;
  END IF;

  -- 2. Récupérer et VERROUILLER l'utilisateur
  SELECT face_vector, centroid_count 
  INTO v_user_vector, v_old_count
  FROM users 
  WHERE id = p_user_id 
  FOR UPDATE;

  -- Initialisation si c'est le premier visage
  IF v_user_vector IS NULL THEN
    v_new_centroid := v_face_vector;
    v_new_count := 1;
  ELSE
    -- Sécurisation de v_old_count s'il est null malgré la présence d'un vecteur
    v_old_count := COALESCE(v_old_count, 0);
    v_new_count := v_old_count + 1;

    -- 3. CALCUL MATHÉMATIQUE (Moyenne pondérée via ARRAY)
    WITH vector_elements AS (
      SELECT 
        u.idx,
        -- Formule : (Ancienne_Val * Ancien_Compte + Nouvelle_Val) / Nouveau_Compte
        ( (u.val * v_old_count) + f.val ) / v_new_count::real as calculated_val
      FROM 
        unnest(cast(v_user_vector as real[])) WITH ORDINALITY AS u(val, idx)
      JOIN 
        unnest(cast(v_face_vector as real[])) WITH ORDINALITY AS f(val, idx) 
      ON u.idx = f.idx
    )
    -- CORRECTION CRITIQUE ICI : ORDER BY idx à l'intérieur de array_agg
    SELECT array_agg(calculated_val ORDER BY idx)::vector INTO v_new_centroid 
    FROM vector_elements;
  END IF;

  -- 4. Mise à jour de la table users
  UPDATE users 
  SET 
    face_vector = v_new_centroid,
    centroid_count = v_new_count,
    is_onboarded = true
  WHERE id = p_user_id;

  -- 5. Recalculer la similarité (1 - Cosine Distance)
  v_new_similarity := 1 - (v_new_centroid <=> v_face_vector);

  -- 6. Enregistrer la similarité
  UPDATE users_faces
  SET similarity = v_new_similarity
  WHERE user_id = p_user_id AND face_id = p_face_id;

  -- 7. Retourner le résultat
  RETURN json_build_object(
    'success', true,
    'new_similarity', v_new_similarity,
    'new_count', v_new_count
  );
END;
$$;
```


### 2.3 Rejeter un faux positif

**Auth :** Requiert utilisateur authentifié.

**Path param :** `face_id` (int) — l'ID du visage à rejeter.

**Logique :**

```sql
CREATE OR REPLACE FUNCTION reject_face_match(p_user_id uuid, p_face_id integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- 1. Insérer dans la Blacklist en récupérant le score AVANT suppression
  INSERT INTO public.rejected_face_matches (user_id, face_id, similarity)
  SELECT 
    p_user_id, 
    p_face_id, 
    similarity -- On capture le score coupable ici !
  FROM public.users_faces
  WHERE user_id = p_user_id AND face_id = p_face_id
  
  -- Si jamais on appelle cette fonction sur un visage déjà supprimé ou inexistant,
  -- on force quand même l'insertion (avec score NULL ou 0) pour sécuriser le ban.
  ON CONFLICT (user_id, face_id) 
  DO UPDATE SET created_at = now(); -- Simple mise à jour pour dire "toujours banni"

  -- 2. Supprimer de la liste active (Clean)
  DELETE FROM public.users_faces
  WHERE user_id = p_user_id AND face_id = p_face_id;

END;
$$;
```

---

## 3. Frontend

### 3.2 Schémas Zod (`user-images.schema.ts`)

Fait des schemas ZOD

### 3.3 API calls (`user-images.api.ts`)

Ecrit la logique metier ici

### 3.4 TanStack Query keys (`queries.ts` — à ajouter)

ajoute des queries si besoin

### 3.5 Route (`routes/my-images.tsx`)

Voici la route ou l'utilisateur accedera a ses photos trouver

### 3.7 Composant page `MyImagesPage`

**Structure du composant :**

```
MyImagesPage
├── Header : titre + compteur + filtre période (dropdown)
├── MyImagesGrid : grille de photos confirmed
│   └── PhotoCard (existant, à réutiliser) × N
│       └── petit label album_name en dessous
└── PossibleImagesSection : section collapsible
    └── ImageCard × N
        └── FeedbackButtons (✓ Moi / ✗ Pas moi)
```

**Comportement détaillé :**

1. **Header**
   - Titre "Mes Photos" + compteur `(47)` = nombre de photos confirmed
   - Dropdown filtre : Toutes / Cette semaine / Ce mois
   - Le filtre modifie le search param `?period=` et refetch la query
   - Attention a la pagination

2. **Grille principale** (photos confirmed, similarity > 0.50)
   - Grille responsive : 2 colonnes mobile, 3 tablette, 4 desktop
   - Chaque photo montre l'image + le nom de l'album en petit en dessous (texte gris, taille réduite)
   - Tri déjà fait côté serveur : `album_date DESC, similarity DESC`
   - Clic sur le nom de l'album -> naviguer vers la page album : `/albums/${album_id}`
   - Clic sur la photo -> Vois la photo en plus grand, possibiliter de telechargement manuel
   - Sélection multiple possible (checkbox) pour téléchargement groupé


3. **Section "Photos possibles"** (similarity 0.45–0.50)
   - **Collapsed par défaut** — afficher un bouton/header cliquable :
     `"▶ X photos possibles — L'IA n'est pas sûre que ce soit toi"`
   - Au clic, la section s'expand et montre les photos dans la même grille
   - Tri côté serveur : `similarity DESC` (plus probable en premier)
   - Chaque photo a deux boutons de feedback :
     - `[✓ C'est moi]` → appelle Accepeter une face `
     - `[✗ Pas moi]` → appelle Rejeter une face

4. **Feedback — Comportement optimistic update**
   - Au clic sur "C'est moi" :
     - Retirer la photo de `possible` et l'ajouter à `confirmed` (optimistic)
     - Appeler Accepter une face en background
     - Toast succès (Sonner) : "Photo confirmée ✓"
     - Si erreur → rollback et toast erreur
   - Au clic sur "Pas moi" :
     - Retirer la photo de `possible` avec animation de disparition
     - Appeler Rejeter une face en background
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

Fais attention en logique metier pas de mentions de photo ou photos seulement images ou image, le terme photo est utiliser que pour l'affichage pour l'utilisateur.
