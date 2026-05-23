# TP6 - API REST et GraphQL avec RxDB

## Objectif

Ce TP met en place une API Node.js qui expose la meme ressource `User` via REST et GraphQL, avec persistance locale en JSON via RxDB. Il etend aussi le modele avec une ressource `Device` liee a un utilisateur.

## Technologies

- Node.js
- Express
- GraphQL HTTP
- RxDB
- Supertest
- Node test runner

## Fonctionnalites

- CRUD `User` en REST
- CRUD `User` en GraphQL
- CRUD `Device` en REST
- CRUD `Device` en GraphQL
- Regles metier partagees entre REST et GraphQL
- Suppression en cascade des devices lorsqu'un utilisateur est supprime
- Verification croisee REST vers GraphQL et GraphQL vers REST
- Persistance locale dans `data/*.snapshot.json`

## Installation

```bash
npm install
```

## Lancement

```bash
npm start
```

Le serveur demarre sur `http://localhost:5000`.

## Endpoints REST

- `GET /users`
- `GET /users/:id`
- `POST /users`
- `PUT /users/:id`
- `DELETE /users/:id`
- `GET /users/:userId/devices`
- `POST /users/:userId/devices`
- `GET /devices/:id`
- `PUT /devices/:id`
- `DELETE /devices/:id`

## GraphQL

Endpoint : `POST /graphql`

Exemple :

```graphql
query {
  users {
    id
    name
    email
    devices {
      id
      name
      type
      status
    }
  }
}
```

## Tests

```bash
npm test
```

## Auteur

- Firas Farhat
