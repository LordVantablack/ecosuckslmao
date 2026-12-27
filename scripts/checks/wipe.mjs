import {login} from './lib.mjs'
for(const w of process.argv.slice(2)){const c=await login(w);console.log(w,(await c('DELETE','account')).s)}
