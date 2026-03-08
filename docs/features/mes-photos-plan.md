# Plan d'implémentation - Feature "Mes Photos"

## Résumé
Page dédiée affichant toutes les photos de l'utilisateur reconnues par l'IA, organisées en deux catégories (confirmées/possibles) avec feedback et filtrage par période.

---

## 🔧 Pré-requis BDD/RPC (à faire par toi)

### Tables/Colonnes
- [x] Table `rejected_face_matches` (déjà créée selon le doc)
- [x] Colonne `centroid_count` sur `users` (déjà ajoutée)

### 3 Fonctions RPC à créer dans Supabase
1. **`get_user_images(p_user_id, p_period, p_limit, p_offset)`** → Retourne les images de l'utilisateur
2. **`confirm_face_match(p_user_id, p_face_id)`** → Confirme un match et met à jour le centroid
3. **`reject_face_match(p_user_id, p_face_id)`** → Rejette un faux positif

---

## 📁 Fichiers à créer

### 1. Schemas Zod
**`apps/frontend/src/services/user-images.schema.ts`**
- `PeriodFilterSchema` (enum: week, month, all)
- `GetUserImagesInputSchema` (period, page, limit)
- `FaceFeedbackInputSchema` (faceId)
- `UserImageSchema` (face_id, image_id, album_id, album_name, minio_key, similarity, facial_area)
- `UserImageWithUrlSchema` (+ image_url, category)
- `GetUserImagesResponseSchema` ({ confirmed: [], possible: [], totals })

### 2. API Server Functions
**`apps/frontend/src/services/user-images.api.ts`**
```typescript
// Pattern: createServerFn().inputValidator(schema).handler()
export const getUserImages = createServerFn()...  // Appelle RPC get_user_images
export const confirmFace = createServerFn()...    // Appelle RPC confirm_face_match
export const rejectFace = createServerFn()...     // Appelle RPC reject_face_match
```

### 3. TanStack Query Hooks
**`apps/frontend/src/services/user-images.queries.ts`**
- `userImagesQueries.all` / `userImagesQueries.list(period)`
- `useUserImages(period)` - Hook avec useSuspenseQuery
- `useConfirmFace()` - Mutation avec optimistic update
- `useRejectFace()` - Mutation avec optimistic update

### 4. Route
**`apps/frontend/src/routes/my-photos.tsx`**
- `beforeLoad`: Auth requise via `beforeLoadAuth('/my-photos')`
- `validateSearch`: Valide `?period=` (week|month|all)
- `Suspense` wrapper avec loading spinner

### 5. Composants (nouveau dossier)
**`apps/frontend/src/components/my-photos/`**
| Fichier | Description |
|---------|-------------|
| `MyPhotosPage.tsx` | Page principale avec header, grilles, états |
| `MyPhotoCard.tsx` | Carte photo avec checkbox, badge album, boutons feedback |
| `PeriodDropdown.tsx` | Sélecteur de période (segmented buttons) |
| `PhotoLightbox.tsx` | Modal agrandissement + téléchargement |
| `SelectionFooter.tsx` | Footer sticky avec compteur + boutons téléchargement |

---

## 📝 Fichier à modifier

### Dashboard - Ajouter lien vers "Mes Photos"
**`apps/frontend/src/routes/dashboard.tsx`**
```typescript
// Ajouter à côté de SignOutButton:
<Link to="/my-photos">
  <Button variant="outline" size="sm">
    <Camera className="h-4 w-4 mr-2" />
    Mes Photos
  </Button>
</Link>
```

---

## 🏗️ Structure de la page

```
MyPhotosPage
├── Header (sticky)
│   ├── Bouton retour dashboard
│   ├── Titre "Mes Photos" + compteur (47)
│   ├── PeriodDropdown (semaine/mois/tout)
│   └── Bouton "Sélectionner" (toggle mode sélection)
│
├── Section "Mes photos" (confirmed, similarity > 0.50)
│   └── Grid responsive (2-3-4-5 colonnes)
│       └── MyPhotoCard × N
│           ├── Checkbox (en mode sélection)
│           ├── Image (clic → lightbox OU toggle sélection)
│           └── Badge album_name (clic → /albums/$albumId)
│
├── Section "Photos possibles" (collapsible, similarity 0.45-0.50)
│   ├── Header cliquable "▶ X photos possibles"
│   └── Grid (quand expanded)
│       └── MyPhotoCard × N
│           ├── Image
│           ├── Badge album
│           └── Boutons feedback (✓ C'est moi / ✗ Pas moi)
│
├── Footer sélection (quand selection.size > 0)
│   ├── Compteur "X photos sélectionnées"
│   ├── Bouton "Tout sélectionner"
│   └── Bouton "Télécharger" (download zip ou séquentiel)
│
└── PhotoLightbox (modal)
    ├── Image agrandie
    ├── Bouton téléchargement
    └── Bouton fermer
```

---

## 🔄 Gestion des états

### Loading
- Suspense avec spinner Loader2

### Empty states
- 0 photos → Message + bouton vers dashboard
- 0 confirmed mais N possible → Section possible auto-expanded

### Optimistic Updates (feedback)
1. **onMutate**: Update cache immédiat (déplace/supprime photo)
2. **onError**: Rollback vers état précédent
3. **onSettled**: Invalidate queries pour sync
4. Toast succès/erreur via Sonner

---

## 📦 Patterns existants à réutiliser

| Pattern | Fichier de référence |
|---------|---------------------|
| createServerFn + RPC | `dashboard.api.ts` |
| Schemas Zod | `dashboard.schema.ts` |
| queryOptions hiérarchiques | `queries.ts` |
| beforeLoadAuth | `auth.api.ts` |
| Grid responsive | `dashboard.tsx`, `photoGallery.tsx` |
| Presigned URLs | `minio.api.ts` (makePresignedUrlsBulk) |
| Toast notifications | Sonner (déjà utilisé partout) |

---

## ✅ Ordre d'implémentation

1. `user-images.schema.ts` - Schemas Zod
2. `user-images.api.ts` - Server functions (3 endpoints)
3. `user-images.queries.ts` - Hooks TanStack Query
4. `PeriodDropdown.tsx` - Composant simple
5. `MyPhotoCard.tsx` - Carte photo
6. `PhotoLightbox.tsx` - Modal agrandissement
7. `SelectionFooter.tsx` - Footer sélection
8. `MyPhotosPage.tsx` - Page principale
9. `my-photos.tsx` - Route
10. `dashboard.tsx` - Ajouter lien

---

## 📥 Téléchargement groupé

### Mode sélection
- Bouton "Sélectionner" dans le header active le mode
- Checkbox apparaît sur chaque MyPhotoCard (section confirmed)
- Clic sur image = toggle sélection (au lieu d'ouvrir lightbox)
- Footer sticky apparaît avec compteur + actions

### Téléchargement
- Utiliser le pattern existant de `photoGallery.tsx` (`handleDownloadSelected`)
- Mobile: Web Share API si disponible
- Desktop: Téléchargement séquentiel ou fetch blob + download

---

## 🧪 Vérification

1. **Navigation**: Dashboard → clic "Mes Photos" → page s'affiche
2. **Filtres**: Changer période → données rafraîchies
3. **Feedback**: Clic "C'est moi" → photo passe en confirmed + toast
4. **Feedback**: Clic "Pas moi" → photo disparaît + toast
5. **Lightbox**: Clic photo → modal + téléchargement fonctionne
6. **Album link**: Clic badge album → navigation vers `/albums/$id`
7. **État vide**: Sans photos → message approprié
8. **Sélection**: Mode sélection → checkboxes → footer visible
9. **Download groupé**: Sélectionner plusieurs → télécharger → fichiers reçus
