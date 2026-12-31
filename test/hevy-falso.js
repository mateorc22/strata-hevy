/* Hevy de mentira, tan estricto como el de verdad: códigos y refresh de un solo uso, caducidad y límite de rutinas. */
export function hevyFalso({ id = 'cli', secreto = 'sec', clave = '11111111-2222-3333-4444-555555555555', entrenos = 23, limite = 4, dura = 3600 } = {}) {
  const h = { codigos: new Set(), refrescos: new Set(), accesos: new Map(), llamadas: [], eventos: [], dura, n: 0, rutinas: [{ id: 'ajena-0001', title: 'Torso', folder_id: 7, created_at: '2026-10-01T10:00:00Z', exercises: [] }],
    w: Array.from({ length: entrenos }, (_, i) => ({ id: 'w' + i, title: 'Entreno ' + i, routine_id: null, start_time: new Date(Date.now() - i * 2 * 864e5 - 36e5).toISOString(), end_time: new Date(Date.now() - i * 2 * 864e5).toISOString(), exercises: [{ title: 'Pull Up', exercise_template_id: '1B2B1E7C', sets: Array.from({ length: 6 }, () => ({ type: 'normal', weight_kg: null, reps: 6 })) }] })) };
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  h.codigo = () => { const c = 'cod' + ++h.n; h.codigos.add(c); return c; };
  h.fetch = async (u, o = {}) => {
    const url = new URL(u), m = o.method || 'GET', H = new Headers(o.headers), cuerpo = o.body == null ? null : String(o.body); h.llamadas.push([m, url.pathname]);
    if (url.pathname === '/api/token') {
      const p = new URLSearchParams(cuerpo); if (p.get('client_id') !== id || p.get('client_secret') !== secreto) return J({ error: 'invalid_client' }, 401);
      const g = p.get('grant_type'), s = g === 'authorization_code' ? h.codigos : h.refrescos, v = p.get(g === 'authorization_code' ? 'code' : 'refresh_token');
      if (!s.delete(v)) return J({ error: 'invalid_grant' }, 400);
      const a = 'acc' + ++h.n, r = 'ref' + h.n; h.accesos.set(a, Date.now() + h.dura * 1000); h.refrescos.add(r);
      return J({ access_token: a, token_type: 'Bearer', expires_in: h.dura, refresh_token: r, username: 'prueba' });
    }
    const b = (H.get('authorization') || '').replace('Bearer ', ''); if (!((h.accesos.get(b) || 0) > Date.now() || H.get('api-key') === clave)) return J({ error: 'unauthorized' }, 401);
    const pg = +url.searchParams.get('page') || 1, tam = +url.searchParams.get('pageSize') || 5, lista = (n, a) => pg > Math.max(1, Math.ceil(a.length / tam)) ? J({ error: 'Page not found' }, 404) : J({ page: pg, page_count: Math.ceil(a.length / tam), [n]: a.slice((pg - 1) * tam, pg * tam) });
    if (m === 'GET' && url.pathname === '/v1/workouts') return tam > 10 ? J({ error: 'pageSize' }, 400) : lista('workouts', h.w);
    if (m === 'GET' && url.pathname === '/v1/workouts/events') { const d = new Date(url.searchParams.get('since')); return tam > 10 || Number.isNaN(+d) ? J({ error: 'bad request' }, 400) : lista('events', h.eventos.filter(e => new Date(e.t) >= d).map(({ t, ...e }) => e)); }
    if (m === 'GET' && url.pathname === '/v1/routines') return lista('routines', h.rutinas);
    if (m === 'GET' && url.pathname === '/v1/exercise_templates') return lista('exercise_templates', [{ id: '1B2B1E7C', title: 'Pull Up', primary_muscle_group: 'lats', secondary_muscle_groups: ['biceps'] }]);
    const una = /^\/v1\/routines\/([\w-]+)$/.exec(url.pathname), r = una && h.rutinas.find(q => q.id === una[1]);
    if (m === 'GET' && una) return r ? J({ routine: r }) : J({ error: 'not found' }, 404);
    const q = cuerpo && JSON.parse(cuerpo).routine; if (q) for (const e of q.exercises) for (const s of e.sets) if ('rpe' in s || (s.reps != null && !Number.isInteger(s.reps))) return J({ error: 'bad set' }, 400);
    if (m === 'POST' && url.pathname === '/v1/routines') { if (h.rutinas.length >= limite) return J({ error: 'routine-limit-exceeded' }, 403); h.rutinas.push({ id: 'nueva-' + ++h.n + '-xx', created_at: new Date().toISOString(), ...q, exercises: q.exercises.map(e => ({ ...e, title: 'x' })) }); return J({ routine: h.rutinas.at(-1) }, 201); }
    if (m === 'PUT' && r) { Object.assign(r, q, { exercises: q.exercises.map(e => ({ ...e, title: 'x' })) }); return J({ routine: r }); }
    return J({ error: 'ruta' }, 404);
  };
  return h;
}
