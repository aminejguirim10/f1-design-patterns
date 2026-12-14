# Apex GP

**Apex GP** est un jeu de course de monoplaces en 3D construit autour d’une simulation de course et de ses décisions de conception. Le projet explore comment des patrons GoF peuvent séparer les règles, les comportements de voiture, la création des pilotes et la communication entre l’application et son interface.

Projet étudiant ING-INF — année universitaire **2026–2027**.

## Le jeu

Le joueur choisit un pilote parmi la grille, sélectionne une session, ses pneus et son rythme, puis prend le départ sur le circuit fictif Riviera GP. Pendant la course, il suit la télémétrie, les chronos, les écarts et le classement, tout en gérant le boost, les drapeaux, les arrêts aux stands et les incidents.

Les sessions disponibles sont les essais libres, les qualifications et le Grand Prix. La distance du Grand Prix est configurable. Le DRS est limité à deux zones du tour — positions normalisées `0.20–0.27` et `0.69–0.78` — et dépend aussi de l’état de course.

### Commandes

| Action | Clavier |
| --- | --- |
| Accélérer | `↑`, `W` ou `Z` |
| Freiner | `↓` ou `S` |
| Tourner à gauche | `←`, `A` ou `Q` |
| Tourner à droite | `→` ou `D` |
| Boost | `Espace` ou `Maj` |
| Démarrer / mettre en pause | `P` |
| Ouvrir l’inspecteur de conception | `G` ou `I` |

L’accélération et la direction peuvent être utilisées simultanément. Des commandes tactiles sont également disponibles.

## Lancer le projet

Prérequis : Node.js compatible avec la version de Next.js du projet et pnpm (`pnpm@12.29.0`).

```bash
pnpm install
pnpm dev
```

L’application est disponible sur [http://localhost:3000](http://localhost:3000).

Pour vérifier le typage et produire le build de production :

```bash
pnpm exec tsc --noEmit
pnpm build
```

## Architecture

Le point d’entrée web est `app/page.tsx`. Le composant `components/f1-racing-game.tsx` gère l’interface et les entrées joueur ; `lib/race/simulation.ts` porte l’état et l’évolution de la course. Les patrons sont regroupés dans `lib/race/patterns/`, puis exposés par `lib/race/patterns.ts`. L’inspecteur `components/design-patterns-inspector.tsx` présente leurs données pendant l’exécution.

Le problème de conception central est la coexistence de règles qui évoluent indépendamment : une course peut changer d’état, une voiture reçoit des effets temporaires, le pilote choisit une stratégie et l’interface réagit aux événements de la simulation. L’objectif architectural est d’éviter de concentrer toutes ces variations dans le composant visuel ou dans une seule logique conditionnelle.

## Décisions de conception

### Faire évoluer les règles et le comportement de course

- **State — `state/race-state.ts`** : `RaceDirector` délègue les règles à un état concret. Le drapeau vert, la Safety Car et la VSC déterminent notamment la vitesse autorisée et l’accès au DRS. Ajouter un état revient à ajouter ses règles plutôt qu’à disperser ses conditions dans toute la simulation.
- **Strategy — `strategy/pace-strategy.ts`** : les modes attaque, équilibré et conservation sont des politiques interchangeables. Le contexte applique leur multiplicateur de rythme et leur taux d’usure sans changer le code qui fait avancer la course.
- **Command — `command/race-command.ts`** : un changement de drapeau est encapsulé dans une commande, exécutée par un invocateur et conservée dans un historique. Cela rend l’action consultable et annulable ; l’inspecteur permet de le constater.

Ces trois patrons isolent des formes différentes de variation : les règles selon le contexte, les algorithmes que le joueur choisit et les actions à exécuter.

### Composer les effets d’une monoplace

- **Decorator — `decorator/car-decorator.ts`** : la simulation enveloppe la voiture de base avec des décorateurs pour les pneus neufs, le DRS, le boost ou les dégâts aérodynamiques. Les bonus de vitesse et les multiplicateurs de grip sont consommés par les calculs de course. Cette composition évite de créer une classe distincte pour chaque combinaison d’effets.

L’inspecteur montre la pile d’effets active. Le DRS, par exemple, ajoute un bonus de vitesse dans ses zones, mais seulement lorsque l’état de course l’autorise.

### Créer et organiser les entités de course

- **Factory Method — `factory-method/driver-factory.ts`** : `ChampionshipDriverCreator` crée les produits pilotes utilisés pour construire `GRID`, puis la simulation utilise cette grille pour initialiser les voitures. La création est séparée de leur utilisation. Un créateur Rookie est également défini, mais le flux de jeu actif utilise le créateur de championnat.
- **Abstract Factory — `abstract-factory/team-package-factory.ts`** : chaque fabrique d’écurie crée une famille cohérente de composants moteur, aérodynamique et stratégie à travers des interfaces communes. La sélection d’un pilote choisit la fabrique correspondante.
- **Composite — `composite/race-composite.ts`** : les pilotes, les garages d’équipe et le paddock forment une hiérarchie partageant une interface. Le paddock agrège notamment les valeurs de rythme des écuries et les rend disponibles à l’inspecteur.

**Périmètre actuel :** les produits de l’Abstract Factory sont affichés dans l’inspecteur, mais leurs valeurs ne modifient pas encore la physique de la voiture. Ils illustrent la création d’une famille de produits cohérents ; le projet ne prétend pas que les chevaux ou le niveau d’appui changent la course.

### Relier simulation, interface et services

- **Observer — `observer/race-observer.ts`** : le jeu s’abonne au bus d’événements et reçoit les notifications via un callback, par exemple pour mettre à jour la radio. L’interface peut ainsi réagir sans que la simulation ait à connaître chaque composant visuel.
- **Singleton — `RaceSimulation.getInstance()`, `RaceEventBus.getInstance()`** : la simulation et le bus d’événements partagent leur instance au sein de l’application. Cela évite que différentes parties du jeu travaillent sur des états de course ou des événements séparés.
- **Proxy — `proxy/telemetry-proxy.ts`** : `TelemetryCacheProxy` applique une mise en cache courte autour du service de télémétrie. L’inspecteur expose les compteurs de succès et de défaut du cache, ce qui permet d’observer ce rôle pendant une partie.

Dans l’implémentation actuelle de l’Observer, la réception est effectuée par le callback fourni à `observe()` ; la méthode `update()` de l’interface reste vide.

## Parcours de découverte

1. Lancez une session et choisissez un pilote, des pneus et un mode de rythme.
2. Démarrez la course avec `P`, accélérez et tournez simultanément pour ressentir les commandes.
3. Essayez un mode de rythme différent avant une nouvelle session ; comparez son effet sur les diagnostics de stratégie.
4. Ouvrez l’inspecteur avec `G` ou `I`. Il expose les états, les décorateurs actifs, l’historique des commandes, les stratégies et les informations de télémétrie.
5. Pendant une course, utilisez les commandes de drapeau pour observer les changements de règles et leurs notifications.

## Collaborateurs

- **Mohamed Amine Jguirim**
- **Fares Tekaya**
