const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { normalizeInviteCode } = require('../client/advanced');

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
    for (const group of this.data.groups) this.migrateGroup(group);
  }

  migrateGroup(group) {
    group.memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
    group.bannedUserIds = Array.isArray(group.bannedUserIds) ? group.bannedUserIds : [];
    group.adminIds = Array.isArray(group.adminIds) ? group.adminIds : [];
    group.inviteExpiresAt ??= null;
    group.inviteMaxUses ??= null;
    group.inviteUseCount = Number.isInteger(group.inviteUseCount) ? group.inviteUseCount : 0;
    return group;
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
    const normalized = normalizeInviteCode(inviteCode);
    if (!normalized) return undefined;
    return this.data.groups.find((group) => normalizeInviteCode(group.inviteCode) === normalized);
  }

  inspectInvite(inviteCode, userId) {
    const group = this.findGroupByInvite(inviteCode);
    if (!group) return { error: 'not-found' };
    this.migrateGroup(group);
    if (group.bannedUserIds.includes(userId)) return { error: 'banned', group };
    if (group.memberIds.includes(userId)) return { group };
    if (group.inviteExpiresAt && Date.parse(group.inviteExpiresAt) <= Date.now()) return { error: 'expired', group };
    if (group.inviteMaxUses && group.inviteUseCount >= group.inviteMaxUses) return { error: 'limit', group };
    return { group };
  }

  createGroup(name, ownerId) {
    const group = {
      id: crypto.randomUUID(),
      name: name.trim(),
      ownerId,
      memberIds: [ownerId],
      bannedUserIds: [],
      adminIds: [],
      inviteCode: createInviteCode(),
      inviteExpiresAt: null,
      inviteMaxUses: null,
      inviteUseCount: 0,
      createdAt: new Date().toISOString()
    };
    this.data.groups.push(group);
    this.save();
    return group;
  }

  joinGroup(group, userId) {
    this.migrateGroup(group);
    if (!group.memberIds.includes(userId)) {
      group.memberIds.push(userId);
      group.inviteUseCount += 1;
      this.save();
    }
    return group;
  }

  regenerateInvite(group, { expiresInHours = null, maxUses = null } = {}) {
    this.migrateGroup(group);
    let inviteCode;
    do inviteCode = createInviteCode();
    while (this.data.groups.some((item) => item.id !== group.id && item.inviteCode === inviteCode));
    const hours = Number(expiresInHours);
    const uses = Number(maxUses);
    group.inviteCode = inviteCode;
    group.inviteExpiresAt = Number.isFinite(hours) && hours > 0
      ? new Date(Date.now() + Math.min(hours, 24 * 365) * 60 * 60 * 1000).toISOString()
      : null;
    group.inviteMaxUses = Number.isInteger(uses) && uses > 0 ? Math.min(uses, 10_000) : null;
    group.inviteUseCount = 0;
    group.updatedAt = new Date().toISOString();
    this.save();
    return group;
  }

  removeMember(group, userId, { ban = false } = {}) {
    this.migrateGroup(group);
    if (userId === group.ownerId) return false;
    const wasMember = group.memberIds.includes(userId);
    group.memberIds = group.memberIds.filter((id) => id !== userId);
    group.adminIds = group.adminIds.filter((id) => id !== userId);
    if (ban && !group.bannedUserIds.includes(userId)) group.bannedUserIds.push(userId);
    if (wasMember || ban) {
      group.updatedAt = new Date().toISOString();
      this.save();
    }
    return wasMember;
  }

  unbanMember(group, userId) {
    this.migrateGroup(group);
    const before = group.bannedUserIds.length;
    group.bannedUserIds = group.bannedUserIds.filter((id) => id !== userId);
    if (group.bannedUserIds.length !== before) this.save();
    return group.bannedUserIds.length !== before;
  }

  setAdministrator(group, userId, administrator) {
    this.migrateGroup(group);
    if (!group.memberIds.includes(userId) || group.ownerId === userId) return false;
    group.adminIds = group.adminIds.filter((id) => id !== userId);
    if (administrator) group.adminIds.push(userId);
    this.save();
    return true;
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

module.exports = { Store, normalizeInviteCode };
