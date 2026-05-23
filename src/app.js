const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { buildSchema } = require('graphql');
const { createHandler } = require('graphql-http/lib/use/express');
const { createDatabase } = require('./data/createDatabase');
const { createUserDeviceService } = require('./services/createUserDeviceService');
const { createRootValue } = require('./graphql/createRootValue');

function sendError(response, error) {
  response
    .status(error.statusCode ?? 500)
    .json({ error: error.message ?? 'Erreur interne du serveur.' });
}

async function createApp(options = {}) {
  const database = await createDatabase(options);
  const service = createUserDeviceService(database);
  const rootValue = createRootValue(service);
  const schema = buildSchema(
    fs.readFileSync(path.join(__dirname, '..', 'schema.gql'), 'utf8'),
  );
  const app = express();

  app.use(express.json());

  app.get('/', (_request, response) => {
    response.json({
      message: 'TP6 REST/GraphQL avec RxDB',
      rest: {
        listUsers: 'GET /users',
        oneUser: 'GET /users/:id',
        createUser: 'POST /users',
        updateUser: 'PUT /users/:id',
        deleteUser: 'DELETE /users/:id',
        listDevicesByUser: 'GET /users/:userId/devices',
        createDeviceForUser: 'POST /users/:userId/devices',
        oneDevice: 'GET /devices/:id',
        updateDevice: 'PUT /devices/:id',
        deleteDevice: 'DELETE /devices/:id',
      },
      graphql: 'POST /graphql',
    });
  });

  app.all(
    '/graphql',
    createHandler({
      schema,
      rootValue,
    }),
  );

  app.get('/users', async (_request, response) => {
    response.json(await service.listUsers());
  });

  app.get('/users/:id', async (request, response) => {
    const user = await service.getUser(request.params.id);

    if (!user) {
      return response.status(404).json({ error: 'Utilisateur non trouve.' });
    }

    response.json(user);
  });

  app.post('/users', async (request, response) => {
    try {
      const user = await service.createUser(request.body);
      response.status(201).json(user);
    } catch (error) {
      sendError(response, error);
    }
  });

  app.put('/users/:id', async (request, response) => {
    try {
      const user = await service.updateUser(request.params.id, request.body);

      if (!user) {
        return response.status(404).json({ error: 'Utilisateur non trouve.' });
      }

      response.json(user);
    } catch (error) {
      sendError(response, error);
    }
  });

  app.delete('/users/:id', async (request, response) => {
    const deleted = await service.deleteUser(request.params.id);

    if (!deleted) {
      return response.status(404).json({ error: 'Utilisateur non trouve.' });
    }

    response.json({ deleted: true });
  });

  app.get('/users/:userId/devices', async (request, response) => {
    const user = await service.getUser(request.params.userId);

    if (!user) {
      return response.status(404).json({ error: 'Utilisateur non trouve.' });
    }

    response.json(user.devices);
  });

  app.post('/users/:userId/devices', async (request, response) => {
    try {
      const device = await service.createDevice(request.params.userId, request.body);
      response.status(201).json(device);
    } catch (error) {
      sendError(response, error);
    }
  });

  app.get('/devices/:id', async (request, response) => {
    const device = await service.getDevice(request.params.id);

    if (!device) {
      return response.status(404).json({ error: 'Device non trouve.' });
    }

    response.json(device);
  });

  app.put('/devices/:id', async (request, response) => {
    try {
      const device = await service.updateDevice(request.params.id, request.body);

      if (!device) {
        return response.status(404).json({ error: 'Device non trouve.' });
      }

      response.json(device);
    } catch (error) {
      sendError(response, error);
    }
  });

  app.delete('/devices/:id', async (request, response) => {
    const deleted = await service.deleteDevice(request.params.id);

    if (!deleted) {
      return response.status(404).json({ error: 'Device non trouve.' });
    }

    response.json({ deleted: true });
  });

  return {
    app,
    service,
    close: async () => database.close(),
  };
}

module.exports = { createApp };
