# DigitalBank

Cette application est le frontend Angular du serveur qui se trouve dans le dépôt suivant :

[e-banking backend](https://github.com/iliasse-e/e-banking-backend)

Cette version utilise désormais **Keycloak** (OpenID Connect / OAuth2 avec PKCE `S256`) pour l'authentification auprès du backend sécurisé par **Spring Security** et **Keycloak**.

## Profils de test

Deux profils ont été créés pour cet exemple ayant le role `USER` et `ADMIN`, 
Si nécéssaire, aller sur la console keycloak :

Lancer le docker dans le serveur e-banking-backend : `docker compose up -d`

Se rendre dans la console keycloak : `http://localhost:8180/admin/master/console/#/ebanking-realm`

- **User**
  - `username`: `client_test`
  - `password`: `1234`

  - **Admin**
  - `username`: `admin_test`
  - `password`: `1234`


## Configuration Keycloak

La configuration Keycloak est définie dans [src/environments/environment.ts](src/environments/environment.ts) :

- **URL du serveur Keycloak** : `http://localhost:8180`
- **Realm** : `ebanking-realm`
- **Client ID** : `ebanking-frontend`

Paramètres attendus côté Keycloak pour le client `ebanking-frontend` :

- **Client authentication** : désactivé (client public SPA)
- **Standard flow** : activé (Authorization Code + PKCE `S256`)
- **Valid redirect URIs** : `http://localhost:4200/*`
- **Valid post logout redirect URIs** : `http://localhost:4200/*`
- **Web origins** : `http://localhost:4200` (ou `+`)
- **Rôles** : rôles de realm ou de client (`ROLE_CLIENT` / `CLIENT`, `ROLE_ADMIN` / `ADMIN`)

---

## Modifications effectuées pour implémenter Keycloak

1. **Configuration d'environnement ([src/environments/environment.ts](src/environments/environment.ts))**
   - Ajout de l'objet `keycloak` (`url`, `realm`, `clientId`) en complément de `apiBaseUrl`.

2. **Vérification SSO silencieuse ([public/silent-check-sso.html](public/silent-check-sso.html))**
   - Ajout de la page statique `silent-check-sso.html` utilisée par `keycloak-js` lors de l'initialisation en mode `check-sso` pour vérifier la session SSO sans redirection complète.

3. **Initialisation au démarrage ([src/app/app.config.ts](src/app/app.config.ts))**
   - Ajout de `provideAppInitializer(() => inject(AuthService).init())` afin d'initialiser l'adaptateur `keycloak-js` avant l'activation des routes et des guards.

4. **Modèles et décodage JWT ([src/app/core/models/auth.models.ts](src/app/core/models/auth.models.ts), [src/app/core/utils/jwt.utils.ts](src/app/core/utils/jwt.utils.ts))**
   - Extension de `JwtPayload` et `AuthUser` pour les claims OIDC Keycloak (`preferred_username`, `email`, `name`, `realm_access.roles`, `resource_access`).
   - Mise à jour de `extractRolesFromPayload` pour lire les rôles depuis `realm_access.roles` et `resource_access` (en ignorant les rôles techniques Keycloak comme `offline_access`, `uma_authorization`, `default-roles-*` et le client `account`), tout en conservant la compatibilité avec `roles` / `authorities`.
   - Ajout de `rolesMatch` pour faire correspondre indifféremment les rôles Keycloak avec ou sans préfixe `ROLE_` (ex. `ADMIN` ↔ `ROLE_ADMIN`).

5. **Service d'authentification ([src/app/core/services/auth.service.ts](src/app/core/services/auth.service.ts))**
   - Remplacement de l'appel HTTP `POST /api/auth/login` et du stockage `sessionStorage` par l'adaptateur officiel `keycloak-js` (injecté via le token `KEYCLOAK_CLIENT`).
   - Initialisation Keycloak avec `onLoad: 'check-sso'`, `pkceMethod: 'S256'` et gestion d'erreur si le serveur Keycloak est indisponible.
   - Gestion de la connexion (`keycloak.login(...)`), de la déconnexion SSO (`keycloak.logout(...)`), de la déconnexion locale en cas de `401` (`localOnly`), et du rafraîchissement automatique du jeton via `keycloak.updateToken(...)`.

6. **Intercepteur HTTP ([src/app/core/interceptors/auth.interceptor.ts](src/app/core/interceptors/auth.interceptor.ts))**
   - Suppression de l'exception `/api/auth/login`.
   - Récupération asynchrone d'un jeton valide (avec rafraîchissement préalable si proche de l'expiration) via `authService.getFreshAuthorizationHeaderValue()` avant chaque requête vers l'API backend.
   - Conservation de la gestion des erreurs `401` (session expirée, redirection vers `/login`) et `403` (toast d'accès refusé).

7. **Interface de connexion et vue Admin ([src/app/features/auth/login.ts](src/app/features/auth/login.ts), [src/app/features/admin/admin.ts](src/app/features/admin/admin.ts))**
   - Remplacement du formulaire identifiant/mot de passe par un écran de connexion SSO redirigeant vers Keycloak (`Se connecter avec Keycloak`), avec affichage du royaume actif et des messages d'état/erreur.
   - Mise à jour du libellé de la page d'administration pour mentionner le jeton JWT Keycloak.

8. **Tests unitaires ([auth.service.spec.ts](src/app/core/services/auth.service.spec.ts), [auth-and-role.guard.spec.ts](src/app/core/guards/auth-and-role.guard.spec.ts), [auth.interceptor.spec.ts](src/app/core/interceptors/auth.interceptor.spec.ts), [error.interceptor.spec.ts](src/app/core/interceptors/error.interceptor.spec.ts))**
   - Adaptation des tests pour mocker `KEYCLOAK_CLIENT` et vérifier l'initialisation `check-sso`, l'extraction des rôles Keycloak (`realm_access` / `resource_access`), le rafraîchissement du jeton, les guards et l'intercepteur HTTP.
