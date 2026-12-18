import {createMemoryEventLog} from '@future-agi/omega-memory/event-log';
const a=createMemoryEventLog({filePath:'runs/_probe/events.jsonl'});
console.log(Object.keys(a).join(' '), Object.getOwnPropertyNames(Object.getPrototypeOf(a)).join(' '));
