// Regroupe les fonctionnalités utilisées par les différents modules de course.

// Partage les types et les données de la course.
export * from "./types";

// Partage le bus qui diffuse les événements de course.
export * from "./singleton/race-event-bus";

// Gère les règles selon l'état actuel de la course.
export * from "./state/race-state";

// Ajoute des effets aux performances d'une monoplace.
export * from "./decorator/car-decorator";

// Regroupe les pilotes et les écuries du championnat.
export * from "./composite/race-composite";

// Crée les pilotes de la grille de départ.
export * from "./factory-method/driver-factory";

// Crée les configurations des écuries.
export * from "./abstract-factory/team-package-factory";

// Ajuste le rythme et l'usure des pneus.
export * from "./strategy/pace-strategy";

// Permet de suivre les événements de course.
export * from "./observer/race-observer";

// Exécute et annule les actions de course.
export * from "./command/race-command";

// Calcule et met en cache les données de télémétrie.
export * from "./proxy/telemetry-proxy";
