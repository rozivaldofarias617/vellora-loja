import { admin, getUser } from '@netlify/identity';

const ADMIN_EMAIL = 'rozivaldofarias617@gmail.com';

export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const user = await getUser();
  if (!user) return Response.json({ error: 'Faça login para continuar.' }, { status: 401 });
  if ((user.email || '').toLowerCase() !== ADMIN_EMAIL) {
    return Response.json({ error: 'Esta conta não está autorizada.' }, { status: 403 });
  }
  if (user.roles?.includes('admin')) {
    return Response.json({ ok: true, alreadyAdmin: true });
  }
  await admin.updateUser(user.id, { app_metadata: { ...(user.appMetadata || {}), roles: ['admin'] } });
  return Response.json({ ok: true, roleUpdated: true, message: 'Acesso administrativo configurado. A sessão precisa ser renovada.' });
};
