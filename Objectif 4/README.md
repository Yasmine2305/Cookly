# Cookly — Objectif 4

Consigne (`Obj_04.pdf`) : diagramme de classes + diagrammes de séquence (PowerPoint), et début de la programmation.

```
Objectif 4/
├─ Cookly_Objective4_Class_Sequence_Diagrams.pptx   ← le livrable (19 slides en 2 parties, notes orateur)
├─ Obj_04.pdf                                       ← la consigne
├─ diagrams/
│  ├─ png/        5 diagrammes de classes + 6 diagrammes de séquence (haute résolution)
│  └─ plantuml/   les mêmes en texte PlantUML (modifiables sur plantuml.com ou dans un outil UML)
└─ code/
   ├─ supabase/schema.sql   backend : tables, sécurité, triggers, photos, données de démo
   └─ cookly/               l'app mobile Expo (voir code/cookly/README.md)
```

## Diagrammes

| Fichier | Contenu |
|---|---|
| `class-overview` | Vue d'ensemble du modèle (19 classes) |
| `class-cookbook` | Compte & carnet de recettes |
| `class-community` | Notes, commentaires, favoris, abonnements, notifications |
| `class-kitchen` | Frigo, planning, liste de courses, magasins |
| `class-services` | Couche application : services et API externes |
| `seq-1` … `seq-6` | Connexion · Créer une recette · Commentaire + notification · Noter · Frigo · Courses + magasin |

## Lancer l'app

1. Une seule fois : coller `code/supabase/schema.sql` dans Supabase → SQL Editor → Run.
2. Dans `code/cookly` :

```powershell
npm install
npx expo start
```

`w` ouvre la version web ; le QR code s'ouvre avec Expo Go sur le téléphone. Compte démo : bouton « Use the demo account ».

Pour envoyer le dossier (zip), on peut supprimer `code/cookly/node_modules` : `npm install` le recrée.
