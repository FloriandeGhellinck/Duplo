# BriqueBox 🧱

Petite application web personnelle pour gérer ses boîtes LEGO® DUPLO® et découvrir
quelles constructions on peut déjà faire avec les pièces qu'on possède — y compris
celles de boîtes jamais achetées.

## Ce que ça fait

- **Mes boîtes** : ajouter/retirer des sets par numéro ou nom (ex. `10914`).
- **Mes pièces** : inventaire automatique calculé depuis les boîtes, ajustable
  pièce par pièce (+ / −) pour les pertes et les briques reçues en vrac.
- **Constructions** : tout le catalogue DUPLO classé par pourcentage de pièces
  déjà possédées, avec la liste exacte de ce qui manque. Option « ignorer les
  couleurs » pour les constructions où la couleur exacte n'a pas d'importance.
- **Notices PDF** : chaque construction renvoie vers la notice officielle sur
  LEGO.com, feuilletable en ligne.

Les données de l'utilisateur (boîtes, ajustements) vivent dans le `localStorage`
du navigateur : aucun compte, aucun serveur de données.

## Lancer

```bash
python3 server.py   # puis http://localhost:8000
```

N'importe quel hébergeur statique fonctionne aussi : déployer le dossier `public/`.

## Données

Le catalogue (`public/catalog.json`, ~1 400 sets DUPLO, plus le catalogue complet ~20 000 sets chargé à la demande) est généré depuis les
téléchargements CSV gratuits de [Rebrickable](https://rebrickable.com/downloads),
utilisés avec attribution comme leur licence le permet. Pour le régénérer :

```bash
mkdir -p data && cd data
for f in sets themes inventories inventory_parts parts colors; do
  curl -O https://cdn.rebrickable.com/media/downloads/$f.csv.gz
done
cd .. && python3 scripts/build_catalog.py
```

Les notices PDF restent hébergées par LEGO ; BriqueBox ne fait que lier vers la
page officielle de chaque set.

## Pistes d'évolution

- Scanner le code-barres / numéro d'une boîte avec l'appareil photo.
- Étendre au-delà du DUPLO (tout le catalogue LEGO tient dans le même pipeline).
- Synchronisation multi-appareils (compte + base de données).
- « Il me manque 3 pièces » : liens d'achat de pièces à l'unité.

Projet personnel, sans affiliation avec le groupe LEGO. LEGO® et DUPLO® sont des
marques du groupe LEGO.

## Base de données (Supabase)

Le schéma vit dans `supabase/migrations/` : une migration SQL horodatée par
changement, jamais d'édition d'une migration déjà appliquée.

Appliquer les migrations sur le projet distant (une fois) :

```bash
npx supabase login          # ou SUPABASE_ACCESS_TOKEN
npx supabase link --project-ref btvdriwhqwhjujjhrkim
npx supabase db push
```

Alternative sans CLI : coller le contenu de la migration dans l'éditeur SQL
du dashboard Supabase et cliquer Run.
