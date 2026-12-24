<div align="center">

# 🏎️ Apex GP

**Jeu de course de monoplaces en 3D construit autour des Design Patterns GoF**

\*Projet étudiant ING-INF · Matière **Design Patterns** — année universitaire **2026–2027\***

[![Démo Vercel](https://img.shields.io/badge/D%C3%A9mo_Live-f1--design--patterns.vercel.app-e10600?style=for-the-badge&logo=vercel&logoColor=white)](https://f1-design-patterns.vercel.app/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F-111111?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**[🚀 Jouer en ligne](https://f1-design-patterns.vercel.app/)** · **[🏗️ Architecture](#-architecture)** · **[🧩 Décisions de conception](#-décisions-de-conception)** · **[🏁 Circuits](#-4-grands-prix-disponibles)**

</div>

---

**Apex GP** est un jeu de course de monoplaces en 3D construit autour d’une simulation de course et de ses décisions de conception. Le projet explore comment des patrons GoF peuvent séparer les règles, les comportements de voiture, la création des pilotes et la communication entre l’application et son interface.

## 🎮 Le jeu

Le joueur choisit un pilote parmi la grille, sélectionne une session, ses pneus, son rythme **et son Grand Prix**, puis prend le départ en 3D. Pendant la course, il suit la télémétrie, les chronos, les écarts et le classement, tout en gérant le boost, les drapeaux, les arrêts aux stands et les incidents.

Les sessions disponibles sont les essais libres, les qualifications et le Grand Prix. La distance du Grand Prix est configurable. Le DRS est limité à deux zones du tour — positions normalisées `0.20–0.27` et `0.69–0.78` sur Monaco — et dépend aussi de l’état de course.

### 🏁 4 Grands Prix disponibles

| Grand Prix            | Pays                | Longueur   | Caractéristiques & ambiance                                                               |
| --------------------- | ------------------- | ---------- | ----------------------------------------------------------------------------------------- |
| 🇲🇨 **Monaco GP**      | Monaco              | `3.337 km` | Circuit urbain côtier, ciel méditerranéen doré et bâtiments en pierre claire              |
| 🇦🇪 **Abu Dhabi GP**   | Émirats arabes unis | `5.281 km` | Crépuscule à Yas Marina, grandes lignes droites, dégagements bleus et ambiance désertique |
| 🇺🇸 **Los Angeles GP** | États-Unis          | `4.612 km` | Boulevard rapide du Pacifique, courbes rapides et lumière corail de fin d’après-midi      |
| 🇯🇵 **Suzuka GP**      | Japon               | `5.807 km` | Enchaînement technique en S, ciel clair et verdure profonde                               |

Chaque Grand Prix dispose de son propre tracé 3D, de ses zones de freinage, de ses **2 zones DRS**, de son éclairage/brouillard dédié et de sa **minimap SVG en direct**.

### ⚙️ Fonctionnalités de simulation

- 🚦 **Télémétrie et carte du circuit** : le HUD affiche la vitesse, les 8 rapports avec une barre de 10 LEDs RPM, l’état du DRS (`ZONE DRS` / `DRS OUVERT`), l’aspiration active et une minimap SVG construite à partir du tracé sélectionné (22 monoplaces et 2 zones DRS).
- 🛞 **Pneus et usure** : les gommes Tendre (rouge), Medium (jaune) et Dur (blanc) sont conservées au départ, visibles sur les flancs des roues de la monoplace du joueur et associées à une jauge d’usure qui réduit progressivement l’adhérence.
- 🪁 **Retour visuel en piste** : l’aileron arrière s’ouvre en zone DRS autorisée, le feu arrière et les disques de frein réagissent au freinage, le portique de départ reflète le drapeau actif et des repères verts matérialisent le début des zones DRS.
- 💥 **Dépassements et contacts** : l’aspiration fonctionne pour le joueur et l’IA, les monoplaces s’écartent pour laisser de la place côte à côte, et les frottements roue-à-roue déclenchent un léger rebond, un ralentissement progressif, des étincelles 3D et un son de contact dédié.
- 🎥 **Caméra, rythme et audio** : la vitesse de défilement et l’accélération sont réglées pour rester lisibles en virage, la caméra suit la courbe devant la voiture et la trajectoire latérale du joueur, et le son moteur s’adapte au régime de chaque rapport.

### ⌨️ Commandes

| Action                               | Clavier           |
| ------------------------------------ | ----------------- |
| ⬆️ Accélérer                         | `↑`, `W` ou `Z`   |
| ⬇️ Freiner                           | `↓` ou `S`        |
| ⬅️ Tourner à gauche                  | `←`, `A` ou `Q`   |
| ➡️ Tourner à droite                  | `→` ou `D`        |
| ⚡ Boost                             | `Espace` ou `Maj` |
| ⏸️ Démarrer / mettre en pause        | `P`               |
| 🧩 Ouvrir l’inspecteur de conception | `G` ou `I`        |

L’accélération et la direction peuvent être utilisées simultanément. Des commandes tactiles sont également disponibles.

---

## 🚀 Lancer le projet

Prérequis : Node.js compatible avec la version de Next.js du projet et pnpm (`pnpm@12.29.0`).

```bash
pnpm install
pnpm dev
```

L’application est disponible localement sur [http://localhost:3000](http://localhost:3000) et en ligne sur **[https://f1-design-patterns.vercel.app/](https://f1-design-patterns.vercel.app/)**.

Pour vérifier le typage et produire le build de production :

```bash
pnpm exec tsc --noEmit
pnpm build
```

---

## 🏗️ Architecture

Le point d’entrée web est `app/page.tsx`. Le composant `components/f1-racing-game.tsx` gère l’interface et les entrées joueur ; `lib/race/simulation.ts` porte l’état et l’évolution de la course. Les définitions des 4 circuits et des rapports/RPM sont centralisées dans `lib/race/track.ts`. Les patrons sont regroupés dans `lib/race/patterns/`, puis exposés par `lib/race/patterns.ts`. L’inspecteur `components/design-patterns-inspector.tsx` présente leurs données pendant l’exécution.

```mermaid
flowchart LR
  subgraph loop["🏎️ boucle de course"]
    ui["f1-racing-game.tsx"] --> scene["f1-race-scene.tsx"]
    ui --> sim["simulation.ts"]
    scene --> sim
    track["track.ts (4 GP)"] --> scene
    track --> sim
  end

  sim -- "State" --> state["RaceDirector\n(race-state.ts)"]
  sim -- "Strategy" --> strat["StrategyContext\n(pace-strategy.ts)"]
  sim -- "Command" --> cmd["RaceCommandInvoker\n(race-command.ts)"]
  sim -- "Decorator" --> deco["CarComponent\n(car-decorator.ts)"]
  sim -- "Factory Method" --> fm["DriverCreator\n(driver-factory.ts)"]
  sim -- "Abstract Factory" --> af["TeamPackageFactory\n(team-package-factory.ts)"]
  sim -- "Composite" --> comp["Paddock / Garage\n(race-composite.ts)"]
  sim -- "Proxy" --> proxy["TelemetryCacheProxy\n(telemetry-proxy.ts)"]

  state -- "Observer" --> bus["RaceEventBus\n(Singleton)"]
  cmd -- "Observer" --> bus
  sim -- "Singleton · Observer" --> bus

  bus --> radio["HUD & Radio"]
  bus --> sparks["Étincelles & Caméra"]
  bus --> audio["race-audio.ts"]

  sim --> insp["design-patterns-inspector.tsx"]
  proxy --> insp
  comp --> insp
  af --> insp
```

Le problème de conception central est la coexistence de règles qui évoluent indépendamment : une course peut changer d’état, une voiture reçoit des effets temporaires, le pilote choisit une stratégie et l’interface réagit aux événements de la simulation. L’objectif architectural est d’éviter de concentrer toutes ces variations dans le composant visuel ou dans une seule logique conditionnelle.

---

## 🧩 Décisions de conception

### 🚦 Faire évoluer les règles et le comportement de course

- **State — `state/race-state.ts`** : `RaceDirector` délègue les règles à un état concret. Le drapeau vert, la Safety Car et la VSC déterminent notamment la vitesse autorisée et l’accès au DRS. Ajouter un état revient à ajouter ses règles plutôt qu’à disperser ses conditions dans toute la simulation.
- **Strategy — `strategy/pace-strategy.ts`** : les modes attaque, équilibré et conservation sont des politiques interchangeables. Le contexte applique leur multiplicateur de rythme et leur taux d’usure sans changer le code qui fait avancer la course.
- **Command — `command/race-command.ts`** : un changement de drapeau est encapsulé dans une commande, exécutée par un invocateur et conservée dans un historique. Cela rend l’action consultable et annulable ; l’inspecteur permet de le constater.

Ces trois patrons isolent des formes différentes de variation : les règles selon le contexte, les algorithmes que le joueur choisit et les actions à exécuter.

### 🛠️ Composer les effets d’une monoplace

- **Decorator — `decorator/car-decorator.ts`** : la simulation enveloppe la voiture de base avec des décorateurs pour les pneus neufs, le DRS, le boost ou les dégâts aérodynamiques. Les bonus de vitesse et les multiplicateurs de grip sont consommés par les calculs de course. Cette composition évite de créer une classe distincte pour chaque combinaison d’effets.

L’inspecteur montre la pile d’effets active. Le DRS, par exemple, ajoute un bonus de vitesse dans ses zones, mais seulement lorsque l’état de course l’autorise.

### 🏭 Créer et organiser les entités de course

- **Factory Method — `factory-method/driver-factory.ts`** : `ChampionshipDriverCreator` crée les produits pilotes utilisés pour construire `GRID`, puis la simulation utilise cette grille pour initialiser les voitures. La création est séparée de leur utilisation. Un créateur Rookie est également défini, mais le flux de jeu actif utilise le créateur de championnat.
- **Abstract Factory — `abstract-factory/team-package-factory.ts`** : chaque fabrique d’écurie crée une famille cohérente de composants moteur, aérodynamique et stratégie à travers des interfaces communes. La sélection d’un pilote choisit la fabrique correspondante.
- **Composite — `composite/race-composite.ts`** : les pilotes, les garages d’équipe et le paddock forment une hiérarchie partageant une interface. Le paddock agrège notamment les valeurs de rythme des écuries et les rend disponibles à l’inspecteur.

**Périmètre actuel :** les produits de l’Abstract Factory sont affichés dans l’inspecteur, mais leurs valeurs ne modifient pas encore la physique de la voiture. Ils illustrent la création d’une famille de produits cohérents ; le projet ne prétend pas que les chevaux ou le niveau d’appui changent la course.

### 📡 Relier simulation, interface et services

- **Observer — `observer/race-observer.ts`** : le jeu s’abonne au bus d’événements et reçoit les notifications via un callback, par exemple pour mettre à jour la radio. L’interface peut ainsi réagir sans que la simulation ait à connaître chaque composant visuel.
- **Singleton — `RaceSimulation.getInstance()`, `RaceEventBus.getInstance()`** : la simulation et le bus d’événements partagent leur instance au sein de l’application. Cela évite que différentes parties du jeu travaillent sur des états de course ou des événements séparés.
- **Proxy — `proxy/telemetry-proxy.ts`** : `TelemetryCacheProxy` applique une mise en cache courte autour du service de télémétrie. L’inspecteur expose les compteurs de succès et de défaut du cache, ce qui permet d’observer ce rôle pendant une partie.

Dans l’implémentation actuelle de l’Observer, la réception est effectuée par le callback fourni à `observe()` ; la méthode `update()` de l’interface reste vide.

---

## 🧭 Parcours de découverte

1. Lancez une session et choisissez un Grand Prix (**Monaco**, **Abu Dhabi**, **Los Angeles** ou **Suzuka**), un pilote, des pneus et un mode de rythme.
2. Démarrez la course avec `P`, accélérez et tournez simultanément pour ressentir les commandes.
3. Essayez un mode de rythme différent avant une nouvelle session ; comparez son effet sur les diagnostics de stratégie.
4. Ouvrez l’inspecteur avec `G` ou `I`. Il expose les états, les décorateurs actifs, l’historique des commandes, les stratégies et les informations de télémétrie.
5. Pendant une course, utilisez les commandes de drapeau pour observer les changements de règles et leurs notifications.

---

## 👥 Collaborateurs

- **Mohamed Amine Jguirim**
- **Fares Tekaya**
