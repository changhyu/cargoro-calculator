const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../promo/index.html','utf8');
const script=html.split('<script>')[1].split('</script>')[0];
const core=script.split('// 화면')[0];
const {fuels,columns,waitingColumns,readRows,readManual,makePack}=vm.runInNewContext(
  core+';({fuels,columns,waitingColumns,readRows,readManual,makePack})',{URL});
const today='2026-12-30';
const base={차종:'가상차',지역:'서울 강서구',업체상호:'가상렌터카',문의전화:'02-000-0000'};
const period={대기시작일:today,대기종료일:'2027-01-01',기간대여료원:'180000'};
const names='휘발유, 디젤, 전기차, 하이브리드, 플러그인 하이브리드, 수소차, LPG';
const reason='연료는 '+names+' 가운데 하나만 쓸 수 있어요.';
function file(header,...values){
  return [header.join(','),...values.map(연료=>{
    const fields={...base,...period,연료};
    return header.map(k=>fields[k] || '').join(',');
  })].join('\r\n');
}
function compare(value,code){
  for(const header of [columns,waitingColumns]){
    const fields=header===columns?base:{...base,...period};
    const expected=readManual({...fields,연료:code},today).cars[0];
    assert.equal(expected.fuel,fuels.get(code));
    const posts=makePack(expected).posts;
    assert.equal(posts.length,4);
    for(const data of [readRows(file(header,value),today),readManual({...fields,연료:value},today)]){
      assert.deepEqual(data.cars[0],expected,value);
      assert.deepEqual(makePack(data.cars[0]).posts,posts);
    }
  }
}

test('all screen labels and codes round trip across both CSV formats and manual entry',()=>{
  const options=[];
  vm.runInNewContext(core+'\n'+script.match(/for \(const \[key,name\] of fuels\).*$/m)[0],
    {fuel:{add:o=>options.push(o)},Option:class{constructor(label,value){this.label=label;this.value=value;}}});
  assert.equal(options.length,7);
  assert.equal(options.map(o=>o.label).join(', '),names);
  for(const {label,value} of options){
    compare(value,value);
    compare(label,value);
    compare(value.toLowerCase(),value);
  }
});
test('aliases, case and whitespace',()=>{
  for(const [input,code] of [['가솔린','GASOLINE'],['경유','DIESEL'],['전기','ELECTRIC'],['수소','HYDROGEN'],
    ['  dIeSeL ','DIESEL'],['플러그인하이브리드','PLUG_IN_HYBRID'],[' 플러그인  하이브리드 ','PLUG_IN_HYBRID']]) compare(input,code);
});
test('unknown fuels use only the allowed names in errors',()=>{
  for(const value of ['석탄','__proto__','constructor']){
    for(const header of [columns,waitingColumns]){
      const data=readRows(file(header,value),today);
      assert.equal(data.cars.length,0);
      assert.equal(data.errors[0].split(' · ')[1],reason);
    }
    const manual=readManual({...base,연료:value},today);
    assert.equal(manual.cars.length,0);
    assert.equal(manual.fieldErrors.연료,reason);
  }
});
test('empty fuel remains optional',()=>compare('',''));
test('only the invalid row is omitted',()=>{
  const data=readRows(file(columns,'경유','석탄','전기차'),today);
  assert.deepEqual(Array.from(data.cars,c=>[c.number,c.fuel]),[[1,'디젤'],[3,'전기차']]);
  assert.equal(data.errors.length,1);
  assert.equal(data.errors[0],'2번째 차량 · '+reason);
});
test('downloadable sample is UTF-8 BOM CSV for two fictional cars',()=>{
  const guide={},link={setAttribute(key,value){this[key]=value;}};
  const setup=script.slice(script.indexOf("el('fuelGuide')"),script.indexOf("el('extra')"));
  vm.runInNewContext(core+'\n'+setup,{el:id=>({fuelGuide:guide,sampleDownload:link})[id]});
  assert.equal(guide.textContent,'연료 칸에는 '+names+'를 쓸 수 있어요.');
  assert.match(html,/<details>[\s\S]*<a id="sampleDownload" download="[^"]+\.csv">견본 CSV 내려받기<\/a>/);
  assert.match(link.href,/^data:text\/csv;charset=utf-8,/);
  const csv=decodeURIComponent(link.href.split(',')[1]);
  const bytes=Buffer.from(csv,'utf8');
  assert.equal(bytes.subarray(0,3).toString('hex'),'efbbbf');
  const lines=csv.slice(1).trimEnd().split(/\r?\n/);
  assert.equal(lines[0],columns.join(','));
  assert.equal(columns.length,15);
  assert.equal(lines.length,3);
  assert.deepEqual(lines.slice(1).map(line=>line.split(',')[3]),['휘발유','전기차']);
  const data=readRows(bytes.toString('utf8'),today);
  assert.equal(data.errors.length,0);
  assert.equal(data.cars.length,2);
  for(const car of data.cars){
    assert.equal(car.shop,'우리동네렌터카');
    assert.equal(car.phone,'02-000-0000');
  }
});
