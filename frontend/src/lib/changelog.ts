// What changed in the app, for its users: shown in the settings ("Notes de version",
// ChangelogSettings). Newest first. Each change shipped to users adds its line
// here, in French and in their words (see CLAUDE.md).

export type ChangeKind = 'new' | 'improved' | 'fixed';

export interface ChangelogEntry {
  // The day it shipped, 'YYYY-MM-DD'
  date: string;
  changes: { kind: ChangeKind; text: string }[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2027-01-02',
    changes: [
      {
        kind: 'improved',
        text: "Présélection du compte choisi dans la liste des comptes lors de la saisie d'une transaction.",
      },
      {
        kind: 'improved',
        text: "Déplacement du choix « Transfert », accompagné d'une icône, au début de la liste des catégories.",
      },
      {
        kind: 'improved',
        text: 'Affichage de notifications confirmant les ajouts, modifications, suppressions et importations, ou signalant une erreur.',
      },
      {
        kind: 'improved',
        text: "Fermeture automatique de la fenêtre d'ajout de transactions après une importation sur téléphone.",
      },
      {
        kind: 'improved',
        text: "Accès permanent à l'ajout d'une catégorie ou d'un groupe dans les paramètres, avec ou sans regroupement.",
      },
    ],
  },
  {
    date: '2026-12-30',
    changes: [{ kind: 'fixed', text: "Correction d'un problème lié à l'importation des relevés Desjardins." }],
  },
  {
    date: '2026-12-24',
    changes: [
      {
        kind: 'fixed',
        text: "Correction d'un problème lié à la détection des transactions déjà présentes lors de l'importation.",
      },
      { kind: 'fixed', text: "Correction d'un problème lié à la date des transactions saisies manuellement." },
      {
        kind: 'improved',
        text: 'Détection des transactions déjà présentes sans distinction des majuscules ni des accents.',
      },
      { kind: 'new', text: 'Ajout des notes de version dans les paramètres.' },
    ],
  },
  {
    date: '2026-11-29',
    changes: [
      { kind: 'improved', text: 'Regroupement de la révision des doublons possibles dans une seule fenêtre.' },
      { kind: 'new', text: "Option de suppression simultanée des deux côtés d'un transfert." },
      {
        kind: 'improved',
        text: 'Maintien des dépassements dans leur catégorie de budget, la marge servant de tolérance.',
      },
      {
        kind: 'new',
        text: "Calendrier des prévisions extensible, aux couleurs des catégories, avec suivi de la progression et ajout d'une prévision par jour.",
      },
    ],
  },
  {
    date: '2026-11-19',
    changes: [
      {
        kind: 'fixed',
        text: "Correction d'un problème lié aux dates du budget.",
      },
      {
        kind: 'fixed',
        text: "Correction d'un problème d'affichage du fonds d'urgence.",
      },
    ],
  },
  {
    date: '2026-11-08',
    changes: [
      { kind: 'new', text: "Suivi des objectifs d'épargne, du fonds d'urgence et des dettes dans l'onglet Objectifs." },
      { kind: 'improved', text: "Vérification automatique des nouvelles versions de l'application installée." },
      {
        kind: 'improved',
        text: 'Optimisation des fenêtres sur mobile : défilement unique et boutons toujours visibles.',
      },
    ],
  },
  {
    date: '2026-11-01',
    changes: [
      { kind: 'new', text: 'Mise à jour de la valeur des comptes de placement.' },
      { kind: 'new', text: "Exclusion d'un compte du solde total." },
      { kind: 'new', text: "Création automatique de la contrepartie d'un transfert vers un compte non importé." },
      { kind: 'improved', text: "Possibilité d'utiliser un même nom de catégorie pour une dépense et un revenu." },
      { kind: 'improved', text: 'Modification des transactions depuis la liste du budget.' },
    ],
  },
  {
    date: '2026-10-26',
    changes: [{ kind: 'improved', text: "Affichage des transactions d'un compte filtrées par période." }],
  },
  {
    date: '2026-10-24',
    changes: [
      { kind: 'new', text: "Compatibilité de l'importation avec les relevés Desjardins." },
      { kind: 'new', text: 'Logos prédéfinis pour les comptes.' },
      { kind: 'improved', text: 'Simplification de la saisie des prévisions.' },
    ],
  },
  {
    date: '2026-10-18',
    changes: [
      { kind: 'new', text: 'Recherche dans les transactions.' },
      {
        kind: 'improved',
        text: 'Modification du budget depuis sa carte et consultation des transactions par catégorie.',
      },
      { kind: 'fixed', text: "Correction d'un problème lors de l'importation des relevés." },
    ],
  },
  {
    date: '2026-10-14',
    changes: [
      { kind: 'improved', text: "Amélioration de l'expérience mobile et simplification de l'ajout de transactions." },
    ],
  },
  {
    date: '2026-10-13',
    changes: [
      { kind: 'new', text: 'Assistant de démarrage.' },
      { kind: 'new', text: "Suppression du compte utilisateur et de l'ensemble de ses données." },
    ],
  },
  {
    date: '2026-10-12',
    changes: [{ kind: 'new', text: 'Connexion avec Google.' }],
  },
  {
    date: '2026-10-11',
    changes: [{ kind: 'new', text: "Installation de l'application sur téléphone et ordinateur." }],
  },
  {
    date: '2026-10-08',
    changes: [
      { kind: 'new', text: "Version mobile de l'application." },
      { kind: 'new', text: "Masquage de l'ensemble des montants de l'application." },
      { kind: 'improved', text: "Intégration des trois derniers mois à l'analyse des dépenses." },
    ],
  },
];
