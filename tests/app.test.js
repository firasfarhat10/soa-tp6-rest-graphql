const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');
const { createApp } = require('../src/app');

async function createTestContext() {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'soa-tp6-'));
  const system = await createApp({
    dataDir,
    databaseName: `tp6-test-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  });

  return {
    ...system,
    cleanup: async () => {
      await system.close();
      await fs.rm(dataDir, { recursive: true, force: true });
    },
  };
}

test('REST user creation is visible from GraphQL', async () => {
  const context = await createTestContext();
  const agent = request(context.app);

  try {
    const created = await agent
      .post('/users')
      .send({
        name: 'Ali Ben Salah',
        email: 'ali@example.com',
        password: '123456',
      })
      .expect(201);

    const graphqlResponse = await agent
      .post('/graphql')
      .send({
        query: `
          query {
            users {
              id
              name
              email
            }
          }
        `,
      })
      .expect(200);

    assert.equal(graphqlResponse.body.errors, undefined);
    assert.ok(
      graphqlResponse.body.data.users.some(
        (user) => user.id === created.body.id && user.email === 'ali@example.com',
      ),
    );
  } finally {
    await context.cleanup();
  }
});

test('GraphQL user creation is visible from REST', async () => {
  const context = await createTestContext();
  const agent = request(context.app);

  try {
    const graphqlResponse = await agent
      .post('/graphql')
      .send({
        query: `
          mutation {
            addUser(
              name: "Amira"
              email: "amira@example.com"
              password: "abc123"
            ) {
              id
              email
            }
          }
        `,
      })
      .expect(200);

    const restResponse = await agent.get('/users').expect(200);

    assert.equal(graphqlResponse.body.errors, undefined);
    assert.ok(
      restResponse.body.some(
        (user) => user.id === graphqlResponse.body.data.addUser.id,
      ),
    );
  } finally {
    await context.cleanup();
  }
});

test('devices are attached to users and deleted in cascade', async () => {
  const context = await createTestContext();
  const agent = request(context.app);

  try {
    const userResponse = await agent
      .post('/users')
      .send({
        name: 'Sarra',
        email: 'sarra@example.com',
        password: 'pwd123',
      })
      .expect(201);

    const deviceResponse = await agent
      .post(`/users/${userResponse.body.id}/devices`)
      .send({
        name: 'Laptop principal',
        type: 'laptop',
        serialNumber: 'SN-001',
        status: 'active',
      })
      .expect(201);

    const graphqlResponse = await agent
      .post('/graphql')
      .send({
        query: `
          query($userId: String!) {
            user(id: $userId) {
              id
              devices {
                id
                name
                type
                status
              }
            }
          }
        `,
        variables: {
          userId: userResponse.body.id,
        },
      })
      .expect(200);

    assert.equal(graphqlResponse.body.errors, undefined);
    assert.equal(graphqlResponse.body.data.user.devices.length, 1);
    assert.equal(graphqlResponse.body.data.user.devices[0].id, deviceResponse.body.id);

    await agent.delete(`/users/${userResponse.body.id}`).expect(200);
    await agent.get(`/devices/${deviceResponse.body.id}`).expect(404);
  } finally {
    await context.cleanup();
  }
});

test('a device cannot be created without a user', async () => {
  const context = await createTestContext();
  const agent = request(context.app);

  try {
    const graphqlResponse = await agent
      .post('/graphql')
      .send({
        query: `
          mutation {
            addDevice(
              userId: "missing-user"
              name: "Serveur orphan"
              type: "server"
              serialNumber: "SN-404"
              status: "active"
            ) {
              id
            }
          }
        `,
      })
      .expect(200);

    assert.ok(Array.isArray(graphqlResponse.body.errors));
    assert.match(graphqlResponse.body.errors[0].message, /Utilisateur non trouve/i);
  } finally {
    await context.cleanup();
  }
});
