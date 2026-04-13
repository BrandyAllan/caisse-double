# Caisse multi-stand - Fruit Stack + Korea Hanina

Cette version contient :
- `home.html` : choix du stand
- `index.html` : écran caisse du stand choisi
- `prep.html` : écran préparation du stand choisi
- `produits.html` : ajout / modification facile des produits du stand choisi
- `config.js` : configuration Supabase
- `schema.sql` : base de données Supabase avec gestion multi-stand
- `app.js` : logique de l'application
- `styles.css` : design mobile avec thème par stand
- `assets/*.svg` : logos de démonstration remplaçables facilement

## 1) Créer la base
1. Crée un projet Supabase.
2. Ouvre **SQL Editor**.
3. Colle tout le contenu de `schema.sql`.
4. Exécute le script.
5. Va dans **Project Settings > API**.
6. Copie `Project URL` et `anon public key` dans `config.js`.

## 2) Tester
- Ouvre `home.html` avec Live Server dans VS Code.
- Choisis **Fruit Stack** ou **Korea Hanina**.
- Le choix du stand est enregistré dans le navigateur.

## 3) Modifier les produits facilement
Va sur `produits.html`.
Tu modifies uniquement les produits du stand actuellement choisi.

## 4) Changer les logos
Le projet inclut des logos SVG de démonstration dans `assets/`.
Pour mettre les logos finaux exacts :
- remplace `assets/fruit-stack-logo.svg`
- remplace `assets/korea-hanina-logo.svg`

Tu peux aussi garder le même nom de fichier et simplement écraser le fichier.

## 5) Structure des données
- `stands` : Fruit Stack / Korea Hanina
- `products` : liés à un stand
- `orders` : liées à un stand
- `order_items` : détail des commandes

## 6) Usage réel
- Téléphone 1 : choisit Fruit Stack
- Téléphone 2 : choisit Fruit Stack préparation
- Téléphone 3 : choisit Korea Hanina
- Téléphone 4 : choisit Korea Hanina préparation

Chaque téléphone ne voit que les données du stand sélectionné.
