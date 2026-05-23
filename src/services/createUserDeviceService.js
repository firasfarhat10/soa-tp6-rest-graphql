const DEVICE_TYPES = new Set(['laptop', 'smartphone', 'tablet', 'server']);
const DEVICE_STATUSES = new Set(['active', 'inactive', 'maintenance']);

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function notFoundError(message) {
  const error = new Error(message);
  error.statusCode = 404;
  return error;
}

function assertNonEmptyString(fieldName, value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw validationError(`Le champ ${fieldName} est obligatoire.`);
  }

  return value.trim();
}

function normalizeUserInput(input) {
  return {
    name: assertNonEmptyString('name', input.name),
    email: assertNonEmptyString('email', input.email).toLowerCase(),
    password: assertNonEmptyString('password', input.password),
  };
}

function normalizeDeviceInput(input) {
  const device = {
    name: assertNonEmptyString('name', input.name),
    type: assertNonEmptyString('type', input.type).toLowerCase(),
    serialNumber: assertNonEmptyString('serialNumber', input.serialNumber),
    status: assertNonEmptyString('status', input.status).toLowerCase(),
  };

  if (!DEVICE_TYPES.has(device.type)) {
    throw validationError('Le type du device est invalide.');
  }

  if (!DEVICE_STATUSES.has(device.status)) {
    throw validationError('Le statut du device est invalide.');
  }

  return device;
}

function toJson(doc) {
  return doc ? doc.toJSON() : null;
}

function createUserDeviceService(database) {
  async function listAllDevices() {
    const docs = await database.devices.find().exec();
    return docs.map((doc) => doc.toJSON());
  }

  async function buildDeviceMap() {
    const devices = await listAllDevices();
    return devices.reduce((map, device) => {
      const currentDevices = map.get(device.userId) ?? [];
      currentDevices.push(device);
      map.set(device.userId, currentDevices);
      return map;
    }, new Map());
  }

  async function ensureUniqueEmail(email, excludedUserId = null) {
    const existing = await database.users.findOne({
      selector: { email },
    }).exec();

    if (existing && existing.primary !== excludedUserId) {
      throw validationError('Adresse e-mail deja utilisee.');
    }
  }

  async function ensureUserExists(userId) {
    const userDoc = await database.users.findOne(userId).exec();

    if (!userDoc) {
      throw notFoundError('Utilisateur non trouve.');
    }

    return userDoc;
  }

  async function getUser(userId) {
    const userDoc = await database.users.findOne(userId).exec();

    if (!userDoc) {
      return null;
    }

    const user = userDoc.toJSON();
    user.devices = await listDevicesByUser(user.id);
    return user;
  }

  async function listUsers() {
    const docs = await database.users.find().exec();
    const devicesByUser = await buildDeviceMap();

    return docs.map((doc) => {
      const user = doc.toJSON();
      user.devices = devicesByUser.get(user.id) ?? [];
      return user;
    });
  }

  async function createUser(input) {
    const user = normalizeUserInput(input);
    await ensureUniqueEmail(user.email);

    const created = await database.users.insert({
      id: database.createId(),
      ...user,
    });

    await database.persistAll();
    return {
      ...created.toJSON(),
      devices: [],
    };
  }

  async function updateUser(userId, input) {
    const userDoc = await database.users.findOne(userId).exec();

    if (!userDoc) {
      return null;
    }

    const nextUser = normalizeUserInput(input);
    await ensureUniqueEmail(nextUser.email, userId);
    await userDoc.incrementalPatch(nextUser);
    await database.persistAll();
    return getUser(userId);
  }

  async function deleteUser(userId) {
    const userDoc = await database.users.findOne(userId).exec();

    if (!userDoc) {
      return false;
    }

    const deviceDocs = await database.devices.find({
      selector: { userId },
    }).exec();

    for (const deviceDoc of deviceDocs) {
      await deviceDoc.remove();
    }

    await userDoc.remove();
    await database.persistAll();
    return true;
  }

  async function getDevice(deviceId) {
    const deviceDoc = await database.devices.findOne(deviceId).exec();
    return toJson(deviceDoc);
  }

  async function listDevicesByUser(userId) {
    const docs = await database.devices.find({
      selector: { userId },
    }).exec();

    return docs.map((doc) => doc.toJSON());
  }

  async function createDevice(userId, input) {
    await ensureUserExists(userId);
    const device = normalizeDeviceInput(input);
    const created = await database.devices.insert({
      id: database.createId(),
      userId,
      ...device,
    });

    await database.persistAll();
    return created.toJSON();
  }

  async function updateDevice(deviceId, input) {
    const deviceDoc = await database.devices.findOne(deviceId).exec();

    if (!deviceDoc) {
      return null;
    }

    const nextDevice = normalizeDeviceInput(input);
    await deviceDoc.incrementalPatch(nextDevice);
    await database.persistAll();
    return deviceDoc.toJSON();
  }

  async function deleteDevice(deviceId) {
    const deviceDoc = await database.devices.findOne(deviceId).exec();

    if (!deviceDoc) {
      return false;
    }

    await deviceDoc.remove();
    await database.persistAll();
    return true;
  }

  return {
    listUsers,
    getUser,
    createUser,
    updateUser,
    deleteUser,
    getDevice,
    listDevicesByUser,
    createDevice,
    updateDevice,
    deleteDevice,
  };
}

module.exports = { createUserDeviceService };
