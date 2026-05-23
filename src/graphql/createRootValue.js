function createRootValue(service) {
  return {
    user: ({ id }) => service.getUser(id),
    users: () => service.listUsers(),
    device: ({ id }) => service.getDevice(id),
    devicesByUser: ({ userId }) => service.listDevicesByUser(userId),
    addUser: ({ name, email, password }) =>
      service.createUser({ name, email, password }),
    updateUser: ({ id, name, email, password }) =>
      service.updateUser(id, { name, email, password }),
    deleteUser: ({ id }) => service.deleteUser(id),
    addDevice: ({ userId, name, type, serialNumber, status }) =>
      service.createDevice(userId, { name, type, serialNumber, status }),
    updateDevice: ({ id, name, type, serialNumber, status }) =>
      service.updateDevice(id, { name, type, serialNumber, status }),
    deleteDevice: ({ id }) => service.deleteDevice(id),
  };
}

module.exports = { createRootValue };
