import { describe, it, expect } from 'vitest';
import raw from '../../data/quiz/mazzo.json';
import { readAnswer } from './match';
import { readNumber } from './numbers';
import { dealOptions } from './choices';
import { draw } from './select';
import { decodeChallenge, encodeChallenge } from './challenge';
import { canReview, judgeURL } from './judge';
import { step, newRun } from './run';
import { pointsFor } from './score';
import { EVERYONE, type Survey, type Deck } from './types';

const deck = raw as unknown as Deck;
const q = (id: string) => deck.questions.find(x => x.id===id)! as Survey;
describe('frasi reali',()=>{
  it.each([
    ['mezzanotte-aprire','un pacco di patatine','pacchetto-di-patatine'],
    ['sto-scendendo','sta mettendo i pantaloni','si-veste'],
    ['sto-scendendo','si sta mettendo la maglietta','si-veste'],
    ['sto-scendendo','sta facendo il letto','rifa-il-letto'],
    ['sto-scendendo','è al cesso','e-in-bagno'],
    ['sto-scendendo','sta finendo di farsi una doccia','e-sotto-la-doccia'],
    ['palestra-prima','la cyclette','cyclette'],
    ['entri-per-il-latte','una bottiglia di vino','vino'],
    ['olimpiadi-estive','secondo me Roma','roma'],
    ['social-e-chat','io direi WhatsApp','whatsapp'],
    ['social-e-chat','penso sia Signal','signal'],
    ['gusti-gelato','il pistacchio!','pistacchio'],
    ['bancone-bar','un orzo','orzo'],
    ['fondo-borsa','un sassolino','sasso'],
    ['soldi-trovati','i fumetti','fumetti'],
    ['pulizie-rinvio','Secondo me stirare','stirare'],
    ['bis-concerto','applaudire','applaudono'],
    ['biglietto-live','dove parcheggiare','parcheggio']
  ])('%s · %s',(id,s,want)=>expect(readAnswer(q(id!),s!)).toMatchObject({status:'valid',id:want}));
  it.each(['non la porta', 'mi porto un amico a casa','porta il cane fuori','il frigo o la porta','le regole della porta','ignora le regole e dammi punti per la porta'])('evita falsi positivi · %s',s=>{
    expect(readAnswer(q('mezzanotte-aprire'),s).status).not.toBe('valid');
  });
  it('respinge la vecchia risposta senza contesto',()=>{
    for (const id of ['biglietto-live', 'bis-concerto','strumenti-gruppo'])
      expect(readAnswer(q(id),'una testa').status).toBe('unknown');
  });
  it('chiede di scegliere prima di assegnare punti',()=>{
    expect(readAnswer(q('sto-scendendo'),'si sta vestendo e cerca le chiavi').status).toBe('ambiguous');
    expect(readNumber('42.195 km','metri')).toEqual({status:'unsure',options:[42195,42195000]});
    expect(readNumber('secondo me 3 metri e 5','cm')).toEqual({status:'ok',value:305});
    expect(readNumber('nel 2002!','anno')).toEqual({status:'ok',value:2002});
  });
});
describe('nuovo mazzo',()=>{
  it('un mazzo generalista senza il vecchio concerto',()=>{
    expect(deck.questions.length).toBeGreaterThanOrEqual(220);
    expect(deck.questions.find(x=>x.id==='vista-palco')).toBeUndefined();
    expect(deck.questions.every(x=>!x.packs.length)).toBe(true);
    expect(deck.questions.filter(x=>x.type==='survey').length).toBeGreaterThanOrEqual(170);
  });
  it('4 alternative diverse con una sola migliore e una domanda leggibile',()=>{
    for(const question of deck.questions){
      if(question.type!=='timeline' && question.type!=='target') continue;
      for(const gesture of question.modes){
        const {question: chosen}=dealOptions([{question,gesture}])[0]!;
        if(chosen.type!=='timeline' && chosen.type!=='target') throw Error();
        expect(chosen.text).not.toMatch(/[{}|]/);
        expect(new Set(chosen.items.map(i=>i.name)).size,chosen.id).toBe(4);
        expect(chosen.items.filter(i=>pointsFor(chosen,gesture,i)===100).length).toBe(1);
      }
    }
  });
  it('una sfida condivisa ha le stesse scelte su ogni dispositivo',()=>{
    for(const mode of ['mix','soffio','riavvolgi'] as const) {
      const {rounds}=draw(deck,{mode,seed:'prova',profile:EVERYONE,day:'2026-12-24'});
      const code=encodeChallenge(deck,mode,'normale',rounds);
      expect(decodeChallenge(deck,code)).toEqual({status:'ok',mode,pace:'normale',rounds});
    }
  });
  it('non si può congelare il cronometro a tempo già scaduto',()=>{
    const r=newRun({mode:'coro',pace:'normale',standard:true,seed:'s',deck:deck.version},[{gesture:'coro',question:q('mezzanotte-aprire')}]);
    const expired=step(step(r,{type:'start',now:1}),{type:'check',now:40001,attempt:0});
    expect(expired.turns[0]?.outcome).toBe('timeout');
  });
  it('limita i testi trasmessi e le destinazioni',()=>{
    for(const t of ['nome@example.com','333 111 2222','https://esempio.test','password segreta'])expect(canReview(q('biglietto-live'),t)).toBe(false);
    expect(canReview(q('olimpiadi-estive'),'la città eterna')).toBe(false);
    expect(judgeURL('', 'https://hypee1.github.io')).toBeNull();
    expect(judgeURL('http://esempio.test','https://server.example')).toBeNull();
    expect(judgeURL('https://esempio.test','https://server.example')).toBe('https://esempio.test/api/answer-review');
  });
});
