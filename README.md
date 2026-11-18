# Nas-Sara Estimation — front Angular 22 (étape 8 bis)

Prérequis : Node `^22.22.3`, `^24.15.0` ou `^26`, backend Spring Boot sur le port 8080 avec les compléments de `../backend`.

```bash
npm install
npm start          # ng serve avec proxy /api -> http://localhost:8080 (proxy.conf.json)
npm run build      # production (télécharge les polices Google : accès internet requis)
```

L'agent saisit son nom au premier lancement ; il est envoyé en en-tête `X-Utilisateur`.
