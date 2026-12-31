// Offline browser and Pages handler checks. Nothing is sent to the website.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { onRequestPost } from '../functions/api/activity.js';

const source = readFileSync(new URL('../js/activity.js', import.meta.url), 'utf8');
const storage = new Map(), posted = [], increments = [];
const localStorage = {
  getItem: k => storage.get(k) ?? null,
  removeItem: k => storage.delete(k),
  setItem: (k,v) => storage.set(k,v),
};
const db = {
  prepare: () => ({bind: (...args) => args.slice(1)}),
  batch: async rows => increments.push(...rows)
};
function submit(data) {
  const request = new Request('http://localhost/api/activity', {
    method:'POST', headers:{Origin:'http://localhost','Content-Type':'application/json'},
    body:JSON.stringify(data)
  });
  return onRequestPost({request,env:{DB:db}});
}
async function visit(when, path, navigator={}, fail=false) {
  const location = new URL(path, 'http://localhost');
  class Clock extends Date {
    constructor(value) { super(value ?? when); }
  }
  vm.runInNewContext(source, {
    window:{},location,navigator,localStorage,Date:Clock,URL,
    document:{referrer:'http://localhost/',addEventListener(){}},
    async fetch(url, opts) {
      assert.equal(url,'/api/activity');
      const data = JSON.parse(opts.body);
      assert.deepEqual(Object.keys(data).sort(), ['first','group','kind','label']);
      posted.push(data);
      return fail ? {status:503} : submit(data);
    }
  });
  await new Promise(resolve=>setImmediate(resolve));
}

const sunday = '2027-03-15T06:59:59Z'; // Pacific Sunday after daylight saving starts.
await visit(sunday, '/index.html?private=value');
await visit(sunday, '/');
await visit(sunday, '/film.html');
await visit(sunday, '/film');
await visit('2027-03-15T07:00:00Z','/film');
await visit('2027-03-16T00:00:00Z','/share');
await visit('2027-03-29T08:00:00Z','/timeline');
assert.deepEqual(increments, [
  ['viewer_new','/'],['weekly_visitor','new'],['viewer_new','/film'],
  ['viewer_returning','/film'],['weekly_visitor','retained'],['viewer_returning','/share'],
  ['viewer_returning','/timeline'],['weekly_visitor','returning']
]);
assert.deepEqual(JSON.parse([...storage.values()][0]),{week:'2027-03-29',group:'returning',pages:['/timeline']});
await visit(sunday,'/drift-boat-people#confirm=test');
await visit(sunday,'/timeline/editor');
await visit(sunday,'/film',{globalPrivacyControl:true});
await visit(sunday,'/',{doNotTrack:'1'});
assert.equal(storage.size,0);
assert.equal(posted.length,5);
await visit(sunday,'/',{},true);
assert.equal(storage.size,0);
await visit(sunday,'/');
assert.equal(posted.at(-1).group,'new');
assert.equal((await submit({...posted[0],label:'/other'})).status,400);
assert.equal((await submit({...posted[0],group:'other'})).status,400);
assert.equal((await submit({...posted[0],first:'true'})).status,400);
console.log('Visitor events, Pacific week boundaries, opt-outs and retries passed.');
