const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { createRxDatabase } = require('rxdb');
const { getRxStorageMemory } = require('rxdb/plugins/storage-memory');
const { wrappedValidateAjvStorage } = require('rxdb/plugins/validate-ajv');

const userSchema = {
  title: 'user schema',
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    name: { type: 'string', minLength: 1, maxLength: 120 },
    email: { type: 'string', minLength: 3, maxLength: 190 },
    password: { type: 'string', minLength: 1, maxLength: 255 },
  },
  required: ['id', 'name', 'email', 'password'],
  indexes: ['email'],
};

const deviceSchema = {
  title: 'device schema',
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    userId: { type: 'string', maxLength: 100 },
    name: { type: 'string', minLength: 1, maxLength: 120 },
    type: {
      type: 'string',
      enum: ['laptop', 'smartphone', 'tablet', 'server'],
    },
    serialNumber: { type: 'string', minLength: 1, maxLength: 120 },
    status: {
      type: 'string',
      enum: ['active', 'inactive', 'maintenance'],
    },
  },
  required: ['id', 'userId', 'name', 'type', 'serialNumber', 'status'],
  indexes: ['userId', 'serialNumber'],
};

async function hashFunction(input) {
  if (input instanceof ArrayBuffer) {
    input = Buffer.from(input);
  }

  if (typeof Blob !== 'undefined' && input instanceof Blob) {
    input = Buffer.from(await input.arrayBuffer());
  }

  if (!Buffer.isBuffer(input)) {
    input = Buffer.from(String(input));
  }

  return createHash('sha256').update(input).digest('hex');
}

async function readSnapshot(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }

    throw error;
  }
}

async function writeSnapshot(filePath, documents) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(documents, null, 2), 'utf8');
}

async function createDatabase(options = {}) {
  const dataDir = options.dataDir ?? path.join(process.cwd(), 'data');
  const usersFile = path.join(dataDir, 'users.snapshot.json');
  const devicesFile = path.join(dataDir, 'devices.snapshot.json');
  const storage = wrappedValidateAjvStorage({
    storage: getRxStorageMemory(),
  });

  const db = await createRxDatabase({
    name: options.databaseName ?? `tp6-${process.pid}-${Date.now()}`,
    storage,
    eventReduce: true,
    multiInstance: false,
    hashFunction,
  });

  await db.addCollections({
    users: { schema: userSchema },
    devices: { schema: deviceSchema },
  });

  const initialUsers = await readSnapshot(usersFile);
  const initialDevices = await readSnapshot(devicesFile);

  if (initialUsers.length > 0) {
    await db.users.bulkInsert(initialUsers);
  }

  if (initialDevices.length > 0) {
    await db.devices.bulkInsert(initialDevices);
  }

  async function persistAll() {
    const userDocs = await db.users.find().exec();
    const deviceDocs = await db.devices.find().exec();
    await writeSnapshot(usersFile, userDocs.map((doc) => doc.toJSON()));
    await writeSnapshot(devicesFile, deviceDocs.map((doc) => doc.toJSON()));
  }

  return {
    db,
    users: db.users,
    devices: db.devices,
    persistAll,
    createId: () => randomUUID(),
    close: async () => {
      await persistAll();
      await db.close();
    },
  };
}

module.exports = { createDatabase };
