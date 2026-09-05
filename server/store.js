const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

class Store {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = { users: [], groups: [] };
    this.load();
  }

  load() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) return;

    const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    this.data.users = Array.isArray(parsed.users) ? parsed.users : [];
    this.data.groups = Array.isArray(parsed.groups) ? parsed.groups : [];
  }

  save() {
    const temporaryPath = `${this.filePath}.tmp`;
    fs.writeFileSync(temporaryPath, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(temporaryPath, this.filePath);
  }

  findUserById(id) {
    return this.data.users.find((user) => user.id === id);
  }

  findUserByUsername(username) {
    const normalized = username.trim().toLowerCase();
    return this.data.users.find((user) => user.normalizedUsername === normalized);
  }

  createUser(username, passwordHash) {
    const user = {
      id: crypto.randomUUID(),
      username: username.trim(),
      normalizedUsername: username.trim().toLowerCase(),
      passwordHash,
      createdAt: new Date().toISOString()
    };
    this.data.users.push(user);
    this.save();
    return user;
  }

  groupsForUser(userId) {
    return this.data.groups.filter((group) => group.memberIds.includes(userId));
  }

  findGroupById(id) {
    return this.data.groups.find((group) => group.id === id);
  }

  findGroupByInvite(inviteCode) {
    return this.data.groups.find((group) => group.inviteCode === inviteCode.trim().toUpperCase());
  }

  createGroup(name, ownerId) {
    const group = {
      id: crypto.randomUUID(),
      name: name.trim(),
      ownerId,
      memberIds: [ownerId],
      inviteCode: createInviteCode(),
      createdAt: new Date().toISOString()
    };
    this.data.groups.push(group);
    this.save();
    return group;
  }

  joinGroup(group, userId) {
    if (!group.memberIds.includes(userId)) {
      group.memberIds.push(userId);
      this.save();
    }
    return group;
  }

  renameGroup(group, name) {
    group.name = name.trim();
    group.updatedAt = new Date().toISOString();
    this.save();
    return group;
  }

  deleteGroup(groupId) {
    const index = this.data.groups.findIndex((group) => group.id === groupId);
    if (index === -1) return false;
    this.data.groups.splice(index, 1);
    this.save();
    return true;
  }
}

function createInviteCode() {
  return crypto.randomBytes(5).toString('hex').toUpperCase();
}

module.exports = { Store };
