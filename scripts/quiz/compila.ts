import { hash } from '../../src/core/quiz/rng.ts';
import { defects, GESTURES } from '../../src/core/quiz/rules.ts';
import { readAnswer } from '../../src/core/quiz/match.ts';
import { readNumber } from '../../src/core/quiz/numbers.ts';
import type { Band, Deck, Estimate, Question, Source, ThemeId, Vague } from '../../src/core/quiz/types.ts';

/** Da testo scritto a mano a mazzo. Non legge e non scrive file: così lo usano anche i test. */
export interface Proof { valid: string; alias: string; aliasFor: string; edge: string; edgeFor: string; off: string }
export interface Draft { question: Question; votes: number[]; proof: Proof | null; where: string }

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const list = (s: string | undefined) => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
/** "Nome ~ alias, alias :: perché" */
function named(text: string) {
  const [left, why] = text.split(' :: ');
  const [name, aliases] = left!.split(' ~ ');
  const a = list(aliases);
  return { id: slug(name!), name: name!.trim(), ...(a.length && { aliases: a }), ...(why && { why: why.trim() }) };
}
function proofOf(text: string, where: string): Proof {
  const [valid, alias, edge, off] = text.split(' | ').map((s) => s.trim());
  const [a, af] = (alias ?? '').split(' > '), [e, ef] = (edge ?? '').split(' > ');
  if (!valid || !a || !af || !e || !ef || !off) throw new Error(`${where}: casi di prova incompleti`);
  return { valid, alias: a, aliasFor: af, edge: e, edgeFor: ef, off };
}

export function readSources(text: string, checked: string): Source[] {
  return text.split('\n').filter((l) => l.startsWith('$ ')).map((l) => {
    const [id, url, publisher, read, dataDate, how, license, expires, transform] = l.slice(2).split(' | ').map((s) => s.trim());
    if (!id || !url?.startsWith('https://') || !publisher || !read || !dataDate || !['pagina', 'ricerca', 'calcolo'].includes(how!)) throw new Error(`Fonte non valida: ${l}`);
    return { id, url, publisher, read, dataDate, checked, how: how as Source['how'], ...(license && license !== '-' && { license }), ...(expires && expires !== '-' && { expires }), ...(transform && transform !== '-' && { transform }) };
  });
}

export function readDrafts(text: string, file: string): Draft[] {
  return text.split(/^## /m).slice(1).map((block) => {
    const [head, prompt, ...rest] = block.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//'));
    const h = head!.split(' | ').map((s) => s.trim());
    // Le scene non scrivono il tipo né le fonti: è sempre "survey", ed è sempre un'opinione di chi scrive.
    const [id, type, theme, family, difficulty, votes, sources] = h.length === 5 ? [h[0], 'survey', h[1], h[2], h[3], h[4], ''] : h;
    const where = `${file} · ${id}`;
    const pick = (mark: string) => rest.filter((l) => l.startsWith(`${mark} `)).map((l) => l.slice(2).trim());
    const base = {
      id: id!, v: 1, text: prompt!, family: family!, theme: theme as ThemeId, packs: [], difficulty: Number(difficulty) as 1 | 2 | 3,
      rule: pick('=')[0] ?? '', status: 'approvata' as const, origin: type === 'survey' ? 'editoriale' as const : 'fonte' as const,
      ...(pick('*')[0] && { gem: pick('*')[0] }), ...(pick('x').length && { outside: pick('x').map((l) => { const n = named(l); return { name: n.name, ...(n.aliases && { aliases: n.aliases }), why: n.why ?? '' }; }) }),
      sources: list(sources),
    };
    const params = Object.fromEntries((pick('%')[0] ?? '').split('; ').filter(Boolean).map((p) => [p.slice(0, p.indexOf('=')), p.slice(p.indexOf('=') + 1)]));
    const need = (k: string) => { if (!params[k]) throw new Error(`${where}: manca "${k}"`); return params[k]; };
    const rows = rest.map((l) => /^(-?\d+(?:\.\d+)?) (.+)$/.exec(l)).filter((m) => m !== null).map((m) => ({ n: Number(m[1]), ...named(m[2]!) }));
    const as = <K extends string>(key: K) => rows.map(({ n, ...r }) => ({ ...r, [key]: n }) as typeof r & Record<K, number>);
    let question: Question;
    if (type === 'survey') {
      const vague: Vague[] = pick('?').map((l) => { const [t, o] = l.split(' > '); return { terms: list(t), options: o!.split(';').map((x) => slug(x)) }; });
      question = { ...base, type, modes: [...GESTURES.survey], items: as('band').map((r) => ({ ...r, band: r.band as Band })), ...(vague.length && { vague }) };
    } else if (type === 'timeline') question = { ...base, type, modes: [...GESTURES.timeline], event: need('evento'), scope: need('ambito'), items: as('year') };
    else if (type === 'target') question = { ...base, type, modes: [...GESTURES.target], target: Number(need('bersaglio')), metric: need('metrica'), unit: need('unità'), scale: need('scala') as 'log', tolerance: Number(need('tolleranza')), items: as('value') };
    else if (type === 'estimate') question = { ...base, type, modes: [...GESTURES.estimate], value: Number(need('valore')), unit: need('unità'), scale: need('scala') as 'log', tolerance: Number(need('tolleranza')), note: pick('!')[0] ?? '' };
    else throw new Error(`${where}: tipo sconosciuto "${type}"`);
    return { question, votes: [...votes!].map(Number), proof: pick('@')[0] ? proofOf(pick('@')[0]!, where) : null, where };
  });
}

/** Ogni domanda porta con sé quattro casi scritti da chi l'ha pensata: qui si controlla che il gioco li legga allo stesso modo. */
export function checkProof({ question: q, proof: p }: Draft): string[] {
  if (!p) return ['mancano i casi di prova'];
  const says = (input: string): string => {
    if (q.type === 'estimate') {
      const r = readNumber(input, q.unit);
      return r.status === 'ok' ? String(r.value) : r.status === 'unsure' ? 'chiedi' : 'formato';
    }
    const r = readAnswer(q, input);
    return r.status === 'valid' ? q.items.find((i) => i.id === r.id)!.name : r.status === 'ambiguous' ? 'chiedi' : r.status === 'outside' ? 'escluso' : 'sconosciuto';
  };
  const bad: string[] = [];
  const valid = says(p.valid), off = says(p.off);
  if (['chiedi', 'formato', 'escluso', 'sconosciuto'].includes(valid)) bad.push(`"${p.valid}" doveva valere, invece: ${valid}`);
  if (says(p.alias) !== p.aliasFor) bad.push(`"${p.alias}" doveva dare ${p.aliasFor}, invece: ${says(p.alias)}`);
  if (says(p.edge) !== p.edgeFor) bad.push(`"${p.edge}" doveva dare ${p.edgeFor}, invece: ${says(p.edge)}`);
  if (off !== (q.type === 'estimate' ? 'formato' : 'sconosciuto')) bad.push(`"${p.off}" è fuori tema, invece: ${off}`);
  return bad;
}
/** Ogni nome e ogni alias scritto deve portare alla sua voce, non a quella di un'altra. */
function checkNames(q: Exclude<Question, Estimate>): string[] {
  return q.items.flatMap((i) => [i.name, ...(i.aliases ?? [])].flatMap((t) => {
    const r = readAnswer(q, t);
    return r.status === 'valid' && r.id === i.id ? [] : [`"${t}" non porta a ${i.name} (${r.status}${r.status === 'valid' ? ` ${r.id}` : ''})`];
  }));
}
export function judge(d: Draft, sources: ReadonlyMap<string, Source>): string[] {
  const sum = d.votes.reduce((a, b) => a + b, 0);
  return [
    ...defects(d.question, sources),
    ...(d.votes.length !== 5 || d.votes.some((v) => !(v >= 0 && v <= 2)) ? ['servono cinque voti da 0 a 2'] : d.votes.includes(0) || sum < 8 ? [`voto editoriale ${sum}/10`] : []),
    ...(d.question.type === 'estimate' ? (d.question.note ? [] : ['manca la nota']) : checkNames(d.question)),
    ...(d.question.type === 'survey' ? d.question.items.filter((i) => !i.why).map((i) => `${i.name}: manca il perché`) : []),
    ...checkProof(d),
  ];
}

export function compile(files: { name: string; text: string }[], checked: string): { deck: Deck; rejected: { id: string; why: string[] }[] } {
  const sources = files.flatMap((f) => readSources(f.text, checked));
  const byId = new Map(sources.map((s) => [s.id, s]));
  if (byId.size !== sources.length) throw new Error('Fonte ripetuta');
  const drafts = files.flatMap((f) => readDrafts(f.text, f.name));
  const ids = drafts.map((d) => d.question.id), texts = drafts.map((d) => d.question.text.toLowerCase());
  const twice = [...ids, ...texts].filter((x, i, a) => a.indexOf(x) !== i);
  if (twice.length) throw new Error(`Domanda ripetuta: ${twice.join(', ')}`);
  const judged = drafts.map((d) => ({ d, why: judge(d, byId) }));
  const questions = judged.filter((x) => !x.why.length).map((x) => x.d.question);
  const used = new Set(questions.flatMap((q) => q.sources));
  const body = { sources: sources.filter((s) => used.has(s.id)), questions };
  return { deck: { version: hash(JSON.stringify(body)).toString(36), ...body }, rejected: judged.filter((x) => x.why.length).map((x) => ({ id: x.d.question.id, why: x.why })) };
}
