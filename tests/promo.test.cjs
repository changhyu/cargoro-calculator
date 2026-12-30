// Run with node --test tests/promo.test.cjs. No browser or network required.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const html = fs.readFileSync(__dirname+'/../promo/index.html','utf8');
const script = html.split('<script>')[1].split('</script>')[0];
const core = script.split('// 화면')[0];
const {readRows,makePack} = vm.runInNewContext(core+';({readRows,makePack})',{URL});
const header = '제조사,차종,연식,연료,승차정원,시간요금원,일요금원,주요금원,월요금원,업체상호,문의전화,기본보험포함,최소운전나이,차량사진URL,지역,지점명,대기시작일,대기종료일,기간대여료원,기간할인율,차량상세URL'.split(',');
const base = ['현대','아반떼','2024','GASOLINE','5','2500','60000','378000','1440000','가상렌터카','02-000-0000','미포함','','','서울 강서구'];
const full = [...base,'합성점','2026-12-30','2027-01-01','180000','0','https://example.invalid/cars/1'];
const second = [...base,'합성점','2027-01-02','2027-01-08','378000','10','https://example.invalid/cars/2'];
const third = [...base,'합성2점','2027-01-09','2027-01-12','240000','0','https://example.invalid/cars/3'];
third[10]='';
full[13]='https://example.invalid/car-1/photos/12345678-1234-4321-abcd-000000000000.jpg';
second[13]='https://example.invalid/car-2/photos/12345678-1234-4321-abcd-010123456789.jpg';
const csv = row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',');
const file = (...rows)=>[header.slice(0,rows[0].length).join(','),...rows.map(csv)].join('\r\n');
const read = (...rows)=>readRows(file(...rows),'2026-12-30');
const changed = (row,index,value)=>row.map((v,i)=>i===index?value:v);

for (const row of [base,full]) test(row.length+' fields omit legacy rates everywhere',()=>{
  const values=['731291','842392','953493','164594'];
  const source=row.slice();
  source.splice(5,4,...values);
  const car=read(source).cars[0];
  const pack=makePack(car);
  assert.equal(pack.posts.length,4);
  assert.doesNotMatch(JSON.stringify([car,pack]).replaceAll(',',''),/731291|842392|953493|164594|월렌트/);
  const drawn=[];
  const ctx={measureText:()=>({width:1}),fillText:text=>drawn.push(text),fillRect(){},save(){},restore(){},translate(){},scale(){},fill(){},beginPath(){},arc(){}};
  const graphics=script.slice(script.indexOf('function illustration('),script.indexOf('let cars='));
  const {poster,optionLabel}=vm.runInNewContext(core+'\n'+graphics+';({poster,optionLabel})',{Path2D:class{}});
  for(const size of [[1200,630],[1080,1080],[1080,1920]])poster({getContext:()=>ctx},car,pack,size);
  assert.doesNotMatch([optionLabel(car),...drawn].join(' ').replaceAll(',',''),/731291|842392|953493|164594|월렌트/);
  assert.equal(drawn.filter(t=>t.includes(row.length===21?'180,000원 · 기본 보험 별도':'휘발유 · 5인승')).length,3);
  for(const bad of ['','0','-1','가격 미정','0,000','01,000','12,34','1.2e3','100.50']){
    const other=source.slice();other.fill(bad,5,9);
    assert.equal(JSON.stringify(makePack(read(other).cars[0])),JSON.stringify(pack));
  }
});
test('two valid periods and missing phone',()=>{
  const {cars,errors}=read(full,second,third);
  assert.equal(cars.length,2);assert.match(errors[0],/문의전화/);
  const a=makePack(cars[0]),b=makePack(cars[1]);
  assert.equal(a.posts[0],'서울 강서구 2024년식 아반떼 렌트\n12월 30일부터 1월 1일까지 비어 있어요.\n이 기간을 모두 빌리면 180,000원이에요. 부가세가 포함된 금액이에요.\n기본 보험은 별도예요.\n가상렌터카 02-000-0000\n차량 정보 https://example.invalid/cars/1');
  for(const [i,text] of b.posts.entries()){
    assert.match(text,/1월 2일부터 8일까지 비어 있어요./);
    assert.match(text,/378,000원/);assert.doesNotMatch(text,/합성점|10%/);
    assert.equal(text.includes('차량 정보 https://example.invalid/cars/2'),i!==3);
  }
});
test('KST midnight, inclusive days and invalid input',()=>{
  const today=vm.runInNewContext(core+';koreanToday');
  assert.equal(today(Date.parse('2026-12-30T14:59:59Z')),'2026-12-30');
  assert.equal(today(Date.parse('2026-12-30T15:00:00Z')),'2026-12-31');
  assert.match(readRows(file(full),'2026-12-31').errors[0],/대기 시작일이 지났어요. 새 파일에서 다시 만들 수 있어요./);
  assert.match(makePack(read(changed(second,17,second[16])).cars[0]).posts[0],/1월 2일 하루 비어 있어요/);
  assert.equal(read(changed(full,17,'2027-01-12')).cars.length,1);
  for(const [i,v] of [[16,''],[17,''],[16,'2026-12-29'],[17,'2027-02-29'],[17,'2026-12-29'],[17,'2027-01-13'],[17,'2027-1-1'],[18,'0'],[18,'-1'],[18,'1.2'],[18,'1e4'],[20,'http://example.invalid'],[20,'javascript:alert(1)'],[20,'https://']]){
    assert.equal(read(changed(full,i,v)).cars.length,0,v);
  }
  const blank=changed(changed(full,18,''),20,'');
  for(const post of makePack(read(blank).cars[0]).posts){assert.match(post,/요금은 전화로 안내해요./);assert.doesNotMatch(post,/차량 정보/)}
  for(const branch of ['고객명 홍길동','010-0000-0000','123가4567','test@example.invalid'])assert.throws(()=>read(base.concat(full.slice(15)),changed(full,15,branch)),/고객 정보/);
  assert.equal(read(changed(changed(full,20,'https://example.invalid/cars/01099990000'),18,'101099990000')).cars.length,1);
});
test('exact headers and widths',()=>{
  for(const n of [16,17,18,19,20,22]){
    const row=[...full,'extra'].slice(0,n);
    assert.throws(()=>readRows([...header,'extra'].slice(0,n).join(',')+'\n'+csv(row)));
  }
  assert.throws(()=>readRows(file(full).replace('지점명,대기시작일','대기시작일,지점명')));
  assert.throws(()=>readRows(file(base).replace('제조사,차종','차종,제조사')));
  assert.throws(()=>read(full,base));
});

test('photo UUIDs stay private and numeric detail URLs remain text',()=>{
  const url='https://example.invalid/cars/12345678-1234-4321-abcd-010123456789';
  const {cars}=read(full,changed(second,20,url));
  assert.equal(cars.length,2);
  for(const car of cars)assert.doesNotMatch(JSON.stringify([car,makePack(car)]),/photos|\.jpg/);
  assert.ok(makePack(cars[1]).posts[0].endsWith('차량 정보 '+url));
  assert.doesNotMatch(makePack(cars[1]).posts[3],/https/);
});
test('15-column format, security and classification',()=>{
  for(const [i,v] of [[1,''],[14,''],[9,''],[10,''],[1,'차'.repeat(40)],[1,'<img>'],[3,'UNKNOWN'],[1,'2022-01-01'],[10,'abc'],[1,'최저가']]){
    assert.equal(read(changed(base,i,v)).cars.length,0,v);
  }
  for(const v of ['12가3456','고객명 홍길동','010-1234-5678'])assert.throws(()=>read(base,changed(base,1,v)),/고객 정보/);
  for(const bad of ['차량번호','고객명','소속ID','지점ID','종료일'])assert.throws(()=>readRows(file(base).replace('연료',bad)));
  assert.throws(()=>readRows(file(base)+'\n"abc'));
  assert.equal(read(changed(base,9,'예시, "제주"\n렌터카')).cars[0].shop,'예시, "제주" 렌터카');
  const van=changed(base,4,'9');
  assert.match(makePack(read(van).cars[0]).label,/9인승/);
  assert.match(makePack(read(changed(van,3,'ELECTRIC')).cars[0]).label,/전기차$/);
  const bare=base.map((v,i)=>[0,2,3,4,11,12].includes(i)?'':v);
  const pack=makePack(read(bare).cars[0]);
  assert.match(pack.posts[0],/보험은 전화로 안내해요./);
  assert.match(pack.posts[3],/받는 곳: 서울 강서구/);
});
test('region labels with and without BOM',()=>{
  for(const bom of ['','\ufeff']){
    for(const [region,expected] of [['세종특별자치시','세종시'],['광주특별시 북구','광주 북구'],['전남광주통합특별시 순천시','순천시'],['서울특별시 강서구','서울 강서구'],['부산 강서구','부산 강서구'],['제주 제주시','제주시'],['경기도 수원시 영통구','수원시 영통구'],['경상남도 고성군','경남 고성군'],['강원특별자치도 고성군','강원 고성군']]){
      for(const row of [base,full]){
        const {cars}=readRows(bom+file(changed(row,14,region)),'2026-12-30');
        assert.equal(cars[0].place,expected);
        assert.ok(makePack(cars[0]).posts[3].includes('#'+expected.replaceAll(' ','')+'렌트카'));
      }
    }
  }
});

test('result and error counts keep the file unit even when every row fails',()=>{
  const bad=changed(base,10,'');
  for(const [rows,title,error,unit] of [
    [[base,base,bad],'차량 2대의 홍보 글과 이미지','홍보 글을 만들지 못한 차량이 1대 있어요.','차량'],
    [[full,second,third],'대기 기간 2건의 홍보 글과 이미지','홍보 글을 만들지 못한 기간이 1건 있어요.','줄']
  ]){
    const data=read(...rows);
    assert.equal(data.heading,title);
    assert.equal(data.errorHeading,error);
    assert.equal(data.errors[0],'3번째 '+unit+' · 문의전화 항목이 비어 있어요.');
    const rejected=read(rows[2]);
    assert.equal(rejected.cars.length,0);
    assert.equal(rejected.errorHeading,error);
    assert.equal(rejected.errors[0],'1번째 '+unit+' · 문의전화 항목이 비어 있어요.');
  }
});

test('local and blog paragraphs omit absent lines without extra blank lines',()=>{
  for(const row of [base,changed(full,12,'26')]){
    const [kakao,local,blog,instagram]=makePack(read(row).cars[0]).posts;
    const waiting=row.length===21;
    const title='서울 강서구 2024년식 아반떼 렌트';
    const fees=waiting?'12월 30일부터 1월 1일까지 비어 있어요.\n이 기간을 모두 빌리면 180,000원이에요. 부가세가 포함된 금액이에요.':'요금은 전화로 안내해요.';
    const insurance='기본 보험은 별도예요.';
    const specs='현대 · 아반떼 · 2024년식 · 휘발유 · 5인승'+(waiting?'\n만 26세부터 운전할 수 있어요.':'');
    const contact='가상렌터카 02-000-0000';
    const end=contact+(waiting?'\n차량 정보 https://example.invalid/cars/1':'');
    const intro=title+'\n\n'+fees+'\n'+insurance+'\n\n'+specs;
    assert.equal(local,intro+'\n받는 곳: 서울 강서구\n\n'+end);
    assert.equal(blog,intro+'\n\n빌리는 방법\n전화로 날짜를 정하면 서울 강서구에서 차를 받을 수 있어요.\n\n'+end);
    assert.equal(kakao,[title,fees,insurance,end].join('\n'));
    assert.equal(instagram,[title,fees,'5인승 · 휘발유 · 받는 곳: 서울 강서구',insurance,contact,'','#서울강서구렌트카 #아반떼렌트 #휘발유렌트'].join('\n'));
  }
});
