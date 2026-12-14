// 回歸測試：用網頁掃描每本書，把清理結果的指紋和 expected.json 比對。
// 用法：node tests/regress.js <書本資料夾> [--update] [--page 網頁檔] [--out 輸出資料夾]
//   --update  把結果寫進 expected.json（新書會自動編號）
//   --page    改用另一個版本的網頁，例如 git show HEAD~1:index.html 存出的檔案
//   --out     另存每本書的清理結果和命中清單，方便用 diff 比較兩個版本
// 書本以檔案內容辨認，檔名不影響結果。需要 Node 和 Playwright。
const {chromium}=require('playwright'), fs=require('fs'), path=require('path'), crypto=require('crypto');
const args=process.argv.slice(2), flag=n=>{const i=args.indexOf(n); return i<0?null:args.splice(i,2)[1]};
const update=args.includes('--update'); if(update)args.splice(args.indexOf('--update'),1);
const page=path.resolve(flag('--page')||path.join(__dirname,'..','index.html')), out=flag('--out'), dir=args[0];
if(!dir){console.error('用法：node tests/regress.js <書本資料夾> [--update] [--page 網頁檔] [--out 輸出資料夾]'); process.exit(2)}
const file=path.join(__dirname,'expected.json'), expected=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const books=fs.readdirSync(dir).filter(n=>/\.txt$/i.test(n)).sort();
(async()=>{
  const browser=await chromium.launch(); let bad=0, next=Object.keys(expected).length+1;
  for(const name of books){
    const buf=fs.readFileSync(path.join(dir,name)), key=sha(buf);
    const ctx=await browser.newContext({acceptDownloads:true}), tab=await ctx.newPage(), errs=[];
    tab.on('pageerror',e=>errs.push(e.message));
    await tab.goto('file://'+page);
    await tab.setInputFiles('#source',{name:'book.txt',mimeType:'text/plain',buffer:buf});
    await tab.waitForSelector('#review:not([hidden])',{timeout:120000});
    const hits=await tab.evaluate(()=>hits.map(h=>({line:h.i+1,to:h.j+1,kind:h.kind,sel:h.selected,reason:h.reason,repeat:h.repeat?h.coverage:0,odd:!!h.odd,custom:!!h.custom,mark:text.slice(h.start,h.end),
      ctx:text.slice(Math.max(0,h.start-25),h.start).split(/\r?\n/).pop()+'【'+text.slice(h.start,h.end).replace(/\r?\n$/,'')+'】'+text.slice(h.end,h.end+25).split(/\r?\n/)[0]})));
    const [dl]=await Promise.all([tab.waitForEvent('download'),tab.click('#save')]);
    const cleaned=fs.readFileSync(await dl.path()); await ctx.close();
    const now={cleaned:sha(cleaned),hits:sha(JSON.stringify(hits)),count:hits.length}, was=expected[key];
    const label=was?was.label:'book'+next++;
    const state=errs.length?'ERROR '+errs.join('; '):!was?'NEW':was.cleaned===now.cleaned && was.hits===now.hits?'SAME':
      'DIFF'+(was.cleaned===now.cleaned?'':' 清理結果')+(was.hits===now.hits?'':' 命中清單')+` (${was.count}→${now.count})`;
    console.log(label.padEnd(7),state.padEnd(28),name);
    if(state!=='SAME')bad++;
    if(out){fs.mkdirSync(out,{recursive:true}); fs.writeFileSync(path.join(out,label+'.txt'),cleaned); fs.writeFileSync(path.join(out,label+'.hits.json'),JSON.stringify(hits,null,1))}
    if(update && !errs.length)expected[key]={label,...now};
  }
  await browser.close();
  if(update){fs.writeFileSync(file,JSON.stringify(expected,null,1)+'\n'); console.log('已更新 expected.json')}
  else console.log(bad?`${bad} 本與指紋不同`:'全部相同');
  process.exit(update||!bad?0:1);
})();
