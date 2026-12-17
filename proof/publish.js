import {draft} from './draft.js';
import {store} from './store.js';
if(!process.argv[2])throw Error('Provide a proof run name');
console.log(await draft(store(process.argv[2])));
