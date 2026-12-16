// 功能檢查：用自己編的小段文字確認幾項容易壞掉的功能，不需要書本。
// 用法：node tests/checks.js [--page 網頁檔]　全部通過時結束碼為 0。需要 Node 和 Playwright。
//
// 1. 可疑殘留：刪除處前、後兩邊都要檢查（曾經只檢查了前面）。這部分直接指定刪除範圍，不受掃描規則日後改動影響。
// 2. 已知號碼的容錯比對：看字形猜錯的數字、夾在中間的一個常用漢字仍認得出；正文的字不可被吃掉。
//    拆成多行的號碼、號碼前後的加群字眼也要一起刪。
// 3. 其他掃描規則（label 標出）：句末後的變形號碼、網站圖示留下的問號、網頁章名裡的字元碼。
const {chromium}=require('playwright'), path=require('path');
const args=process.argv.slice(2), at=args.indexOf('--page');
const page=path.resolve(at<0?path.join(__dirname,'..','index.html'):args[at+1]);

// 每段文字裡用【】標出要刪除的範圍；want 是殘留清單應有的項目（理由關鍵字＋被標出的字），空陣列表示不該列出任何殘留。
const residue=[
  {name:'刪除處後面的罕見字母', text:'　　他笑了笑，没有说话。【更多好文请加群955169408】ɋգ羣\n　　第二天早上下雨了。', want:[['罕見字母','ɋգ羣']]},
  {name:'刪除處前面的罕見字母', text:'　　他笑了笑，没有说话。綆ɊԚ【群955169408】\n　　第二天早上下雨了。', want:[['罕見字母','綆ɊԚ']]},
  {name:'三處刪除點後面都留著同樣的字', text:['　　她推开门走了进去。【群952160283】鈤鈤肉','　　窗外的雨还在下。【群952160283】鈤鈤肉','　　他终于开口说话了。【群952160283】鈤鈤肉'].join('\n'), want:[['多處','鈤鈤肉'],['多處','鈤鈤肉'],['多處','鈤鈤肉']]},
  {name:'廣告插在句子中間，後面的正文不算殘留', text:['　　“双修【更多小说资源+Q群926667510】法？姐姐怎么会。”','　　他运转【更多小说资源+Q群926667510】法。不大一会儿。','　　这是什么【更多小说资源+Q群926667510】法？他问。'].join('\n'), want:[]},
  {name:'章名行不算', text:['第1章 【群952160283】上','　　正文一。','第2章 【群952160283】上','　　正文二。','第3章 【群952160283】上','　　正文三。'].join('\n'), want:[]},
  {name:'顏文字不算罕見字母', text:'　　作者有话：快开车了，大家别急【群952160283】ಥ_ಥ\n　　第二天。', want:[]},
  {name:'括號顏文字不算罕見字母', text:'　　某茶一定可以做到！(;´༎ຶД༎ຶ`)【~一0八五九2九2一七~】\n　　第二天。', want:[]},
];

// 已知號碼：前兩行用一般寫法教會網頁這個號碼，第三行是變形寫法。keep 是清理後必須保留的字，gone 是必須刪掉的字。
const numbers=[
  {name:'夾在號碼中間的常用漢字', text:['　　她看着窗外的雨。加群684885156','　　他转身离开了。加群684885156','　　说着她停顿了一下。裙6㈧剩8芭5①56'], keep:['说着她停顿了一下。'], gone:['剩8芭']},
  {name:'看字形猜錯的數字', text:['　　她看着窗外的雨。加群799292019','　　他转身离开了。加群799292019','　　黎恩特哭着摇头。7⑨9З⑨2019他没有再说话。'], keep:['黎恩特哭着摇头。他没有再说话。'], gone:['З⑨2019']},
  {name:'號碼頭尾的漢字不當作數字', text:['　　她看着窗外的雨。加群952160283','　　他转身离开了。加群952160283','　　他九就是52160283这个人'], keep:['他九就是']},
  {name:'拆成一行一兩個字的號碼', text:['　　她看着窗外的雨。加群684576495','　　他转身离开了。加群684576495','　　说着她停顿了一下。','群','6八','四五','7','64','9','5','　　她又笑了。'], keep:['说着她停顿了一下。','她又笑了。'], gone:['6八','四五']},
  {name:'逗號前的加群字眼、號碼後的催更字眼', text:['　　她看着窗外的雨。加群952160283','　　他转身离开了。加群952160283','　　他终于笑了。君*羊，九五二一六零二八三群员求文催更正理'], keep:['他终于笑了。'], gone:['君*羊','群员求文']},
  {name:'號碼前隔著顏文字的漢字不算數字', text:['　　她看着窗外的雨。加群1085929217','　　他转身离开了。加群1085929217','　　某茶一定可以(*¯︶¯*)~一0八五九2九2一七~'], keep:['某茶一定可以(*¯︶¯*)'], gone:['一0八五九']},
  {name:'作者的珠珠加更說明不整行刪除', text:['　　她看着窗外的雨。加群1085929217','　　他转身离开了。加群1085929217','　　今日更新完成，300珠加更随后奉上(￣∇￣)~一0八五九2九2一七~'], keep:['今日更新完成，300珠加更随后奉上(￣∇￣)'], gone:['一0八五九']},
  {name:'一般句子裡的數字不受影響', text:['　　她看着窗外的雨。加群952160283','　　他转身离开了。加群952160283','　　三点八分，他走了九步，又停了两次。'], keep:['三点八分，他走了九步，又停了两次。']},
  {name:'諧音字拼成的號碼連同前面的斜線碎片', text:['　　她看着窗外的雨。加群1001522156','　　他转身离开了。加群1001522156','　　他终于开口。/3?/意玲玲意吴贰二衣⑤柳/'], keep:['他终于开口。'], gone:['/3?','意玲玲']},
  {label:'變形號碼', name:'句末標點後只剩一串變形號碼', text:['　　废话!她要是能开口早就开口了!⒎25零68零8零','　　她又疑惑提醒。ε②977遛47932'], keep:['她要是能开口早就开口了!','她又疑惑提醒。'], gone:['⒎25','ε②977']},
  {label:'網站圖示', name:'章名、按鈕字旁邊只剩「?」的行（三章以上）刪除，正文中間的不動', text:['第1章 开始','?','收藏到书柜????书籤????留言送礼???','?','　　正文一。','第2章 继续','?','　　正文二。','　　她看着他。','?','　　他笑了。','第3章 结束','?','　　正文三。'], keep:['第1章 开始\n　　正文一。','第2章 继续\n　　正文二。','她看着他。\n?\n　　他笑了。','第3章 结束\n　　正文三。'], gone:['收藏到书柜']},
  {label:'網頁章名', name:'章名裡的字元碼（&#039;）不影響重複章名的比對', text:['（番外上）惯你们一次(●&#039;◡&#039;●) < 某书（ABO）(某某)｜PO18臉紅心跳','来源网址： https://www.po18.tw/books/1/articles/2','','（番外上）惯你们一次(●\'◡\'●)','　　正文开始了。'], keep:['（番外上）惯你们一次(●\'◡\'●)\n　　正文开始了。'], gone:['&#','PO18']},
];

(async()=>{
  const browser=await chromium.launch(), tab=await browser.newPage(), errs=[];
  tab.on('pageerror',e=>errs.push(e.message));
  await tab.goto('file://'+page);
  let fail=0;
  const report=(ok,name,detail)=>{ if(!ok)fail++; console.log((ok?'PASS ':'FAIL ')+name+(ok?'':'\n     '+detail)); };

  for(const c of residue){
    const got=await tab.evaluate(src=>{
      let plainText='', marks=[];
      for(const part of src.split(/(【[^【】]*】)/)){
        if(part.startsWith('【')){const s=part.slice(1,-1); marks.push([plainText.length,plainText.length+s.length]); plainText+=s}
        else plainText+=part;
      }
      text=plainText;
      const starts=[0,...[...text.matchAll(/\n/g)].map(m=>m.index+1)], row=x=>starts.filter(s=>s<=x).length-1;
      hits=marks.map(([a,b])=>({i:row(a),j:row(a),kind:'ad',reason:'測試',selected:true,start:a,end:b}));
      return leftovers().filter(x=>!/^仍含|^仍有/.test(x.why)).map(x=>[x.why,text.slice(x.start,x.end).trim()]);
    },c.text);
    const ok=got.length===c.want.length && c.want.every(([why,s],k)=>got[k][0].includes(why) && got[k][1]===s);
    report(ok,'可疑殘留：'+c.name,'得到 '+JSON.stringify(got));
  }

  for(const c of numbers){
    // 前後加幾段普通正文，免得整段被當成書首、書末的宣傳區。
    const prose=['　　天色渐渐暗了下来，街上的行人越来越少。','　　她把伞收好，轻轻推开了咖啡店的门。','　　店里很安静，只有咖啡机偶尔发出声响。'];
    const out=await tab.evaluate(src=>{text=src; hits=scan(text,[]); return clean(text,hits)},[...prose,...c.text,...prose].join('\n'));
    const lost=(c.keep||[]).filter(s=>!out.includes(s)), left=(c.gone||[]).filter(s=>out.includes(s));
    report(!lost.length && !left.length,(c.label||'已知號碼')+'：'+c.name,(lost.length?'不該刪卻刪了 '+lost.join('、')+'；':'')+(left.length?'該刪卻留著 '+left.join('、'):'')+'\n     清理後：'+JSON.stringify(out));
  }

  if(errs.length){fail++; console.log('FAIL 網頁錯誤 '+errs.join('; '))}
  await browser.close();
  console.log(fail?fail+' 項未通過':'全部通過');
  process.exit(fail?1:0);
})();
