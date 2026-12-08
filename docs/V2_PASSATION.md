# Pulsaride V2 · Guide pour l’équipe

En V1, Pulsaride gérait la file de demandes, les disponibilités et le cycle
d’affectation. La V2 ajoute le triage automatique des messages libres, un pipeline
d’événements Kafka et un tableau de bord qui permet de suivre le trajet d’une
demande.

## Ce qui se passe quand une demande arrive

1. `POST /api/v2/requests` enregistre la demande et `request.created.v1` dans la
   même transaction PostgreSQL. L’outbox publie ensuite l’événement vers Kafka.
2. Le worker IA consomme l’événement. En mode `external`, il appelle `/predict`
   de Darija Health NLP avec le message. Le service FastAPI extrait les symptômes,
   propose une spécialité et estime l’urgence avec des règles. Pulsaride normalise
   les spécialités et applique son propre seuil d’urgence et des règles de routage
   pour certains signaux d’alerte.
3. Le worker produit `request.triaged.v1`. Le consommateur de dispatch applique
   le résultat et lance l’affectation avec la stratégie `S4`. Les consommateurs
   enregistrent les événements déjà traités. Les échecs Kafka persistants vont
   vers un topic d’erreurs après plusieurs tentatives.
4. La salle de contrôle affiche les demandes, les créneaux, les événements et
   l’historique des transitions. L’atelier de triage appelle `POST /ai/triage`
   pour analyser un message isolé sans déclencher d’affectation.

[Architecture Pulsaride](ARCHITECTURE.md) · [Contrat API](API_CONTRACT.md) · [Événements](events/README.md)

## Rôle de Darija Health NLP

- `/predict` fournit le triage en darija, en arabe ou en français. Le moteur peut
  charger MARBERT ou utiliser les solutions de repli disponibles dans le service.
  Le checkpoint MARBERT se récupère à part pour reproduire les sorties du modèle.
- `/guidance` est un parcours distinct dans le dépôt Darija. Il répond à des
  questions sur les services de santé au Maroc à partir d’un corpus de sources.
  Le mode extractif affiche un passage et le mode génératif peut utiliser Groq.
  Pulsaride appelle `/predict` pour le dispatch.
- En démo isolée, l’équipe peut activer l’enregistrement des corrections humaines.
  Une correction conserve les étiquettes initiales et corrigées. Les nouvelles
  corrections entrent dans l’export après sélection explicite, pour une revue
  avant entraînement.

[Révision Darija Health NLP testée avec Pulsaride](https://github.com/SalmaneSossey/darija-health-nlp/commit/f67c05a) · [Configuration de l’intégration](V2_AI_TRIAGE_DARIJA.md) · [Contrat des corrections](API_CONTRACT.md#triage-feedback)

## Démonstration en quelques minutes

Lance d’abord Pulsaride en mode local depuis la racine du dépôt.

```bash
AI_PROVIDER=mock docker compose up --build
```

1. Ouvre `http://localhost:8080/control-room.html?demo=1` et sélectionne une
   demande fictive pour voir les transitions. Essaie ensuite un exemple enregistré
   dans l’atelier de triage.
2. Ouvre `http://localhost:8080/control-room.html` pour consulter la file et la
   capacité du backend en cours d’exécution. Le mode `mock` utilise les règles
   locales sans clé d’API.
3. Pour tester l’intégration réelle, place le clone Darija à côté de Pulsaride et
   configure le modèle selon le guide d’intégration. Redémarre avec
   `AI_PROVIDER=external docker compose --profile ai up --build`, puis lance
   `python3 simulator/live_ai_redflag_regression.py`.

Le rapport d’évaluation publié indique un macro-F1 de 47,87 % sur les spécialités
et 86 signaux d’alerte détectés sur 86 dans le corpus évalué. Ces résultats
décrivent une évaluation d’ingénierie avec des données de sources différentes.
Ils doivent être relus avec la provenance du corpus et les limites de l’évaluation.

[Résultats et provenance des données](evaluation/AI_EVALUATION.md)
