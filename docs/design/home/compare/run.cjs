const {chromium}=require('playwright'),B=require('./built.cjs'),D=require('./drawn.cjs'),fs=require('fs');
(async()=>{const names=process.argv.slice(2).length?process.argv.slice(2):Object.keys(B.S);const b=await chromium.launch();fs.mkdirSync(__dirname+'/out',{recursive:true});
const dp=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});await dp.goto('http://localhost:4173/gab.css');
const todo=[...names];await Promise.all([0,1,2].map(async()=>{let n;while(n=todo.shift()){try{const {p,ctx}=await B.open(b,n);await p.mouse.move(0,0);await p.screenshot({path:`${__dirname}/out/${n}-b.png`});await ctx.close()}catch(e){console.log(n,'FAIL',e.message.split('\n')[0])}}}));
for(const n of names){await dp.setViewportSize(n=='Laptop'?{width:1280,height:800}:{width:390,height:844});try{await D(dp,n)}catch{continue};await dp.screenshot({path:`${__dirname}/out/${n}-d.png`})}
await b.close()})()
