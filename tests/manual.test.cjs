const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(__dirname+'/../promo/index.html','utf8');
const core = html.split('<script>')[1].split('// 화면')[0];
const {readManual,makePack} = vm.runInNewContext(core+';({readManual,makePack})',{URL});
const base={차종:'가상차',지역:'서울 강서구',업체상호:'가상렌터카',문의전화:'02-000-0000'};
const terms={대기시작일:'2026-12-30',대기종료일:'2027-01-01',기간대여료원:'180000'};
const read=fields=>readManual({...base,...fields},'2026-12-30');

test('manual terms appear together in posts and poster only when complete',()=>{
  for(let mask=0;mask<8;mask++){
    const input=Object.fromEntries(Object.entries(terms).filter((_,i)=>mask&(1<<i)));
    const data=read(input);
    assert.equal(data.cars.length,1);
    const pack=makePack(data.cars[0]);
    assert.equal(pack.posts.length,4);
    for(const post of pack.posts){
      assert.doesNotMatch(post,/undefined|null|\n\n\n|^\s|\s$| ·  · /);
      assert.equal(post.includes('12월 30일부터 1월 1일까지'),mask===7);
      assert.equal(post.includes('180,000원'),mask===7);
    }
    assert.equal(pack.highlight,mask===7?'12월 30일~1월 1일':'');
    assert.equal(pack.caption.includes('180,000원'),mask===7);
  }
});

test('manual errors identify the field even with partial terms',()=>{
  for(const [key,value] of [...Object.keys(base).map(k=>[k,'  ']),['차종','<img>'],['업체상호','고객명'],['지역','서울'],['문의전화','abc'],['연식','22'],['대기시작일','2026-12-29'],['대기종료일','2027-02-29'],['대기종료일','2026-12-29'],...['0','-1','1.2','1e4'].map(v=>['기간대여료원',v])]){
    const data=read({[key]:value});
    assert.equal(data.cars.length,0);
    assert.ok(data.fieldErrors[key],key);
  }
  for(const end of ['2026-12-31','2027-01-15']){
    assert.ok(read({...terms,대기시작일:'2027-01-01',대기종료일:end}).fieldErrors.대기종료일);
  }
});

test('manual entry and an equivalent CSV share the same pack',()=>{
  const readRows=vm.runInNewContext(core+';readRows',{URL});
  const fields={...base,...terms,연료:'ELECTRIC',연식:'2025'};
  const header=vm.runInNewContext(core+';waitingColumns');
  const file=header.join(',')+'\n'+header.map(k=>fields[k] || '').join(',');
  const csv=readRows(file,'2026-12-30');
  assert.deepEqual(makePack(read(fields).cars[0]),makePack(csv.cars[0]));
});

test('total rental fee label states VAT and currency',()=>{
  assert.match(html,/<label>총 대여료\(부가세 포함, 원\)<input name="기간대여료원"/);
});

test('only manual fees accept correctly grouped thousands',()=>{
  for(const amount of ['180,000','1,000','12,345,678','123,456,789']){
    const data=read({...terms,기간대여료원:amount});
    assert.equal(data.cars[0]?.amount,amount.replaceAll(',',''));
    for(const post of makePack(data.cars[0]).posts) assert.ok(post.includes(amount+'원'));
  }
  for(const amount of ['1,80','1,0000','1234,567','1,,000','01,000','0,000','1,000,']){
    const data=read({...terms,기간대여료원:amount});
    assert.equal(data.cars.length,0);
    assert.equal(data.fieldErrors.기간대여료원,'1원 이상의 금액만 쓸 수 있어요.');
  }
  const {waitingColumns,readRows}=vm.runInNewContext(core+';({waitingColumns,readRows})',{URL});
  const fields={...base,...terms,기간대여료원:'"180,000"'};
  const csv=waitingColumns.join(',')+'\n'+waitingColumns.map(k=>fields[k] || '').join(',');
  const data=readRows(csv,'2026-12-30');
  assert.equal(data.cars.length,0);
  assert.match(data.errors[0],/기간대여료원/);
});

test('date pickers reject impossible dates and incomplete native input',()=>{
  for(const key of ['대기시작일','대기종료일']){
    assert.ok(html.includes('name="'+key+'" type="date"'));
    assert.equal(read({[key]:'2027-02-29'}).fieldErrors[key],'실제 날짜만 쓸 수 있어요.');
    const partial=readManual(base,'2026-12-30',[key]);
    assert.equal(partial.cars.length,0);
    assert.equal(partial.fieldErrors[key],'실제 날짜만 쓸 수 있어요.');
  }
});
