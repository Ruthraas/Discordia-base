// Group operations use bounded HTTPS requests; never depend on a live socket.
// Injected dependencies keep authorization and failure paths testable without production data.
function createGroupService({ uid, user, read, write, restRead = read, restUpdate, code,
  normalizeInviteCode, randomUUID = () => crypto.randomUUID() }) {
async function requestGroupOverRest(path, options) {
  const me = uid();
  const body = options.body ? JSON.parse(options.body) : {};
  if (path === '/api/groups') {
    const name = String(body.name || '').trim();
    if (name.length < 2 || name.length > 40) throw new Error('Use um nome de grupo de 2 a 40 caracteres.');
    const id = randomUUID(), inviteCode = code();
    const group = { name, ownerId: me, inviteCode, inviteExpiresAt: 0 };
    await restUpdate({ ['rooms/' + id]: group });
    await restUpdate({ ['members/' + id + '/' + me]: { username: user().username, inviteCode } });
    await restUpdate({ ['userRooms/' + me + '/' + id]: true });
    await restUpdate({ ['invites/' + inviteCode]: id });
    return { group: { ...group, id, adminIds: [] } };
  }
  const inviteCode = normalizeInviteCode(body.inviteCode);
  if (!inviteCode) throw new Error('Código de convite inválido.');
  const id = await restRead('invites/' + inviteCode);
  if (!id) throw new Error('Convite inexistente ou revogado.');
  // A guest cannot read the room until its membership exists.
  await restUpdate({ ['members/' + id + '/' + me]: { username: user().username, inviteCode } });
  await restUpdate({ ['userRooms/' + me + '/' + id]: true });
  const group = await restRead('rooms/' + id);
  if (!group) throw new Error('Grupo não encontrado.');
  return { group: { ...group, id, adminIds: [] } };
}

async function groups() {
  const ids = await read('userRooms/' + uid()) || {};
  const found = await Promise.all(Object.keys(ids).map(async (id) => {
    try { const meta = await read('rooms/' + id); return meta ? { ...meta, id, adminIds: [] } : null; }
    catch (error) { if (error.code === 'PERMISSION_DENIED') return null; throw error; }
  }));
  return found.filter(Boolean);
}

async function request(path, options = {}) {
  const method = options.method || 'GET';
  if ((path === '/api/groups' || path === '/api/groups/join') && method === 'POST') {
    return requestGroupOverRest(path, options);
  }
  const me = uid();
  const body = options.body ? JSON.parse(options.body) : {};
  if (path === '/api/session') return {
    user: user(),
    token: 'firebase',
    groups: await groups(),
    iceServers: [
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };
  if (path === '/api/groups' && method === 'GET') return { groups: await groups() };
  const match = path.match(/^\/api\/groups\/([^/]+)(?:\/(invite|members|leave)(?:\/([^/]+))?)?$/);
  if (!match) throw new Error('Operação indisponível no modo Internet.');
  const [, id, action, target] = match;
  if (path.endsWith('/leave') && method === 'POST') {
    const group = await read('rooms/' + id);
    if (group?.ownerId === me) throw new Error('O proprietário deve apagar o grupo em vez de sair.');
    // Rules authorize deletion per session, not at presence/$room/$uid.
    const presence = await read('presence/' + id) || {};
    const changes = { ['members/' + id + '/' + me]: null, ['userRooms/' + me + '/' + id]: null };
    for (const session of Object.keys(presence[me] || {})) changes['presence/' + id + '/' + me + '/' + session] = null;
    await restUpdate(changes);
    return { ok: true };
  }
  const group = await read('rooms/' + id);
  if (!group) throw new Error('Grupo não encontrado.');
  if (group.ownerId !== me) throw new Error('Somente o proprietário administra grupos no modo Internet.');
  if (action === 'members' && method === 'GET') {
    const members = await read('members/' + id) || {}, banned = await read('bans/' + id) || {};
    return { members: Object.entries(members).filter(([key]) => !banned[key]).map(([id, data]) => ({ id, username: data.username })),
      banned: Object.entries(banned).map(([id, data]) => ({ id, username: data.username || 'Integrante' })) };
  }
  if (action === 'members' && target) {
    if (target === group.ownerId) throw new Error('O proprietário não pode ser removido.');
    if (method === 'DELETE') {
      if (body.ban) await write('bans/' + id + '/' + target, { username: (await read('members/' + id + '/' + target))?.username || 'Integrante' });
      await write('members/' + id + '/' + target, null);
      return { ok: true };
    }
    if (method === 'PATCH' && body.action === 'unban') { await write('bans/' + id + '/' + target, null); return { ok: true }; }
    throw new Error('Delegação de administradores está disponível apenas no modo local nesta versão.');
  }
  if (action === 'invite' && method === 'POST') {
    if (body.maxUses) throw new Error('Limite de usos está disponível apenas no modo local. Use validade ou revogue o convite.');
    if (body.expiresInHours != null && (!Number.isFinite(Number(body.expiresInHours)) || Number(body.expiresInHours) < 0)) throw new Error('Validade de convite inválida.');
    const previous = group.inviteCode;
    group.inviteCode = code();
    group.inviteExpiresAt = body.expiresInHours ? Date.now() + Math.min(8760, Number(body.expiresInHours)) * 3600000 : 0;
    await write('rooms/' + id, group);
    await write('invites/' + previous, null);
    await write('invites/' + group.inviteCode, id);
  } else if (!action && method === 'DELETE') {
    // One atomic update: permission checks see the existing owner metadata.
    await restUpdate({
      ['members/' + id]: null, ['bans/' + id]: null,
      ['presence/' + id]: null, ['signals/' + id]: null,
      ['invites/' + group.inviteCode]: null, ['rooms/' + id]: null,
      ['userRooms/' + me + '/' + id]: null
    });
    return { ok: true };
  } else if (!action && method === 'PATCH') {
    group.name = String(body.name || '').trim();
    if (group.name.length < 2 || group.name.length > 40) throw new Error('Use um nome de 2 a 40 caracteres.');
    await write('rooms/' + id, group);
  } else throw new Error('Operação indisponível.');
  return { group: { ...group, id, adminIds: [] } };
}


return { request, groups };
}
module.exports = { createGroupService };
