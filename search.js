// TF-IDF over the project READMEs, with a small dictionary of related words (English and Spanish).
const Search = (() => {
  const STOP = new Set(('a an and any are as at be by can did do does for from has have he his how i in is it its know me of on or show that the this to was what when where which who will with you your project projects repo about work worked ' +
    'el la los las un una de del en con que quien como para por y o es al se su sus lo mas proyecto proyectos sobre alejandro trabajo').split(' '));
  const RELATED = {
    voice: 'speech call transcribe audio', voz: 'voice speech call transcribe', llamada: 'call voice', speech: 'voice transcribe',
    agente: 'agent tool', agent: 'tool', llm: 'agent language model', llms: 'agent language model', ia: 'ai model', rag: 'retrieval source agent',
    fraud: 'deception disguised payment warning threat', scam: 'deception disguised payment warning threat', phishing: 'deception disguised payment link', fraude: 'deception disguised payment warning', estafa: 'deception disguised payment warning',
    finance: 'company filing price bank money', finanza: 'company filing price bank money', financiero: 'company filing price bank', money: 'payment expense', dinero: 'payment expense money', pago: 'payment', gasto: 'expense', banco: 'bank',
    crypto: 'bitcoin price', trading: 'game reward strategy price', juego: 'game', game: 'trading reward', quant: 'trading strategy', photo: 'image caption', foto: 'photo image caption', caption: 'photo image', bolsa: 'price volatility', prediccion: 'forecast predict', predecir: 'forecast predict', forecasting: 'predict volatility', risk: 'volatility probability accident', riesgo: 'risk volatility probability',
    vision: 'image photo video cnn', image: 'cnn imagenet', imagen: 'image cnn', paper: 'exact results training', research: 'exact results training cnn', investigacion: 'exact results training cnn',
    recommendation: 'recommender item user', recomendacion: 'recommendation recommender user', anime: 'ratings item',
    hackathon: 'place', winner: '1st place', award: '1st place', premio: '1st place', ganar: '1st place',
    sport: 'race watch tennis football ball player', deporte: 'race watch tennis football ball player', futbol: 'football ball team', soccer: 'football ball team', tenis: 'tennis player ball', barcelona: 'football', sql: 'agent data', testing: 'harness experiment test', carrera: 'race run', fitness: 'race workout', running: 'race run', reloj: 'watch',
    privacy: 'encrypted device key', privacidad: 'encrypted device key', encryption: 'encrypted key', cifrado: 'encrypted key', security: 'encrypted key attack',
    emergency: 'flood rescue', emergencia: 'emergency flood rescue', inundacion: 'flood', politics: 'parliament debate', politica: 'parliament debate', parlamento: 'parliament',
    traffic: 'accident road', trafico: 'traffic accident road', accidente: 'accident', verificar: 'check verify', hallucination: 'wrong number check', web: 'browser react', mobile: 'phone', movil: 'phone', frontend: 'react typescript', transformer: 'network',
  };
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function stem(w) {
    if (w.length > 6 && w.endsWith('ing')) w = w.slice(0, -3);
    else if (w.length > 5 && w.endsWith('ed')) w = w.slice(0, -2);
    else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
    return w.length > 4 && w.endsWith('e') ? w.slice(0, -1) : w;
  }
  const ALIAS = { won: 'award', win: 'award', wins: 'award', gano: 'award', ganado: 'award' };
  const raw = s => (norm(s).match(/[a-z0-9]{2,}/g) || []).filter(w => !STOP.has(w)).map(w => ALIAS[w] || w);
  const terms = s => raw(s).map(stem);

  const docs = BRAIN.repos.map(r => {
    const head = [r.name, r.name, r.text, r.text, r.fact, r.award || '', r.stack.join(' ')].join(' ');
    const passages = [r.text, r.fact, ...(r.award ? [r.award + '.'] : []), ...r.readme].map((text, i) => ({ text, lift: i < 3 ? 1.3 : 1, t: terms(text) }));
    const n = {};
    for (const w of [...terms(head), ...r.readme.flatMap(terms)]) n[w] = (n[w] || 0) + 1;
    return { r, n, passages };
  });
  const df = {};
  for (const d of docs) for (const w in d.n) df[w] = (df[w] || 0) + 1;
  const idf = w => Math.log(1 + docs.length / (df[w] || docs.length * 9));
  for (const d of docs) {
    d.v = {}; let s = 0;
    for (const w in d.n) { d.v[w] = (1 + Math.log(d.n[w])) * idf(w); s += d.v[w] ** 2; }
    d.len = Math.sqrt(s);
  }

  function plan(query) {
    const own = [...new Set(raw(query))], q = {}, extra = [];
    for (const w of own) {
      q[stem(w)] = 1;
      const rel = RELATED[w] || RELATED[w.replace(/e?s$/, '')] || RELATED[stem(w)];
      if (rel) for (const x of rel.split(' ')) if (!(stem(x) in q)) { q[stem(x)] = .45; extra.push(x); }
    }
    return { own, extra: [...new Set(extra)], q };
  }
  function rank({ q }) {
    const ql = Math.sqrt(Object.entries(q).reduce((s, [w, k]) => s + (k * idf(w)) ** 2, 0)) || 1;
    return docs.map(d => {
      let s = 0;
      for (const w in q) if (d.v[w]) s += q[w] * idf(w) * d.v[w];
      return { id: d.r.id, r: d.r, d, score: s / (ql * Math.sqrt(d.len)) };
    }).sort((a, b) => b.score - a.score);
  }
  // best sentence of a project, and which query words it really contains
  function evidence({ q }, { d }) {
    let best = null;
    for (const p of d.passages) {
      const hit = [...new Set(p.t.filter(w => w in q))];
      const s = hit.reduce((a, w) => a + q[w] * idf(w), 0) / Math.pow(p.t.length + 6, .25) * p.lift;
      if (hit.length && (!best || s > best.s)) best = { s, text: p.text, hit };
    }
    return best;
  }
  return { plan, rank, evidence };
})();
if (typeof module !== 'undefined') module.exports = Search;
