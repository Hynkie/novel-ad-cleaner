// 刪除內容檢查：列出每本書裡會被刪掉、又含有作者的話常見字眼（珠、加更、求收藏、作者…）的片段，
// 避免改規則時把作者的話、書訊當廣告刪掉。看過、確定該刪的片段記在 reviewed.json（只存雜湊值，不含書的內容），之後不再列出。
// 用法：node tests/removed.js <書本資料夾> [--approve] [--all] [--page 網頁檔]
//   --approve  把這次列出的片段全部記為「已看過」
//   --all      連已看過的也列出
// 有未看過的片段時結束碼為 1。書本以檔案內容辨認，檔名不影響結果。需要 Node 和 Playwright。
const {chromium}=require('playwright'), fs=require('fs'), path=require('path'), crypto=require('crypto');
const args=process.argv.slice(2), flag=n=>{const i=args.indexOf(n); return i<0?null:args.splice(i,2)[1]};
const opt=n=>{const i=args.indexOf(n); if(i<0)return false; args.splice(i,1); return true};
const approve=opt('--approve'), all=opt('--all');
const page=path.resolve(flag('--page')||path.join(__dirname,'..','index.html')), dir=args[0];
if(!dir){console.error('用法：node tests/removed.js <書本資料夾> [--approve] [--all] [--page 網頁檔]'); process.exit(2)}
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const expected=JSON.parse(fs.readFileSync(path.join(__dirname,'expected.json'),'utf8'));
const file=path.join(__dirname,'reviewed.json'), reviewed=new Set(fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[]);
// 作者的話、書訊常見的字眼。廣告也可能有，所以只是列出來給人看，不是判定。
const words=/珠|加更|收藏|[评評][论論]|留言|投喂|打[赏賞]|[谢謝]|小可[爱愛]|么么|麼麼|鞠躬|[请請]假|[断斷]更|存稿|卡文|[码碼]字|作者|作家|[读讀]者|大家|宝宝们|寶寶們|晚安|抱歉|番外|完[结結]|[开開]坑|新文/;
// 同一片段只差在數字（日期、號碼、章號）時算同一個。
const key=s=>sha(s.replace(/\s+/g,'').replace(/[\p{N}]/gu,'#'));
const books=fs.readdirSync(dir).filter(n=>/\.txt$/i.test(n)).sort();
(async()=>{
  const browser=await chromium.launch(); let fresh=0;
  for(const name of books){
    const buf=fs.readFileSync(path.join(dir,name)), label=expected[sha(buf)]?.label||name;
    const ctx=await browser.newContext(), tab=await ctx.newPage(), errs=[];
    tab.on('pageerror',e=>errs.push(e.message));
    await tab.goto('file://'+page);
    await tab.setInputFiles('#source',{name:'book.txt',mimeType:'text/plain',buffer:buf});
    await tab.waitForSelector('#review:not([hidden])',{timeout:120000});
    const cut=await tab.evaluate(()=>hits.filter(h=>h.selected).map(h=>({line:h.i+1,reason:h.reason,mark:text.slice(h.start,h.end),
      ctx:text.slice(Math.max(0,h.start-20),h.start).split(/\r?\n/).pop()+'【'+text.slice(h.start,h.end).replace(/\r?\n/g,'⏎').replace(/⏎$/,'')+'】'+text.slice(h.end,h.end+20).split(/\r?\n/)[0]})));
    await ctx.close();
    if(errs.length){console.log(label,'ERROR',errs.join('; '));fresh++;continue}
    const seen=new Set(), list=[];
    for(const x of cut){
      if(!words.test(x.mark))continue;
      const k=key(x.mark);
      if(seen.has(k))continue;
      seen.add(k);
      const old=reviewed.has(k);
      if(!old)fresh++;
      if(approve)reviewed.add(k);
      if(!old || all)list.push((old?'  已看過 ':'  未看過 ')+'L'+x.line+' '+x.reason+'｜'+x.ctx.slice(0,160));
    }
    if(list.length)console.log(label+'  '+name+'\n'+list.join('\n'));
  }
  await browser.close();
  if(approve){fs.writeFileSync(file,JSON.stringify([...reviewed].sort(),null,1)+'\n'); console.log('已更新 reviewed.json')}
  else console.log(fresh?fresh+' 個片段未看過':'沒有未看過的片段');
  process.exit(approve||!fresh?0:1);
})();
