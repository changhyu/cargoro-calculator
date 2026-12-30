const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {spawnSync}=require('node:child_process');
/** @param {string} file */
const read=file=>fs.readFileSync(file,'utf8');
const root=path.resolve(__dirname,'..');
const promo=read(path.join(root,'promo/index.html'));
const calc=read(path.join(root,'index.html'));

test('promo introduction and preview use approved sample data',()=>{
  assert.ok(promo.includes('<title>차량 홍보 글 만들기 | 카고로</title>'));
  assert.ok(promo.includes('<h1>홍보 글과 이미지가<br>바로 나와요</h1>'));
  assert.ok(promo.includes('차종과 지역, 연락처만 넣으면 카카오톡, 당근, 블로그, 인스타그램 글과 이미지 3장이 만들어져요.'));
  assert.doesNotMatch(promo,/eyebrow|가상 업체|가상렌터카|064-000-0000/);
  assert.match(promo,/placeholder="우리동네렌터카"/);
  const script=promo.split('<script>')[1];
  const core=script.split('// 화면')[0];
  const example=script.slice(script.indexOf('function example()'),script.indexOf('function illustration('));
  const post=vm.runInNewContext(core+example+';makePack(example().cars[0]).posts[0]',{URL});
  assert.match(post,/우리동네렌터카 02-000-0000/);
});

test('both tools share approved colors and focus',()=>{
  for(const page of [promo,calc]){
    const tokens=page.match(/:root\s*\{([^}]+)\}/)?.[1];
    assert.ok(tokens);
    for(const token of ['green:#096456','hover:#074E44','paper:#FFFFFF','soft:#E2F3EF','ink:#102824','muted:#415C58','wash:#F5F6F8'])
      assert.ok(tokens.includes('--'+token),token);
    assert.match(page,/:focus-visible\s*\{[^}]*var\(--green\)/);
  }
});

test('embed adds shared navigation and footer only to output and rejects missing links or github.io before writing',t=>{
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tools-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  for(const file of ['scripts/build-embed.mjs','promo/index.html','index.html']){
    fs.mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});
    fs.copyFileSync(path.join(root,file),path.join(dir,file));
  }
  /** @param {string} out */
  const build=out=>spawnSync(process.execPath,[path.join(dir,'scripts/build-embed.mjs'),path.join(dir,out)],{encoding:'utf8',timeout:5000});
  const result=build('out');
  assert.equal(result.status,0,result.stderr);
  /** @type {[string,string,Record<string,string>][]} */
  const routes=[['promo',promo,{'../':'/','../index.html':'/rental-calculator/'}],
    ['rental-calculator',calc,{'./':'/','promo/':'/promo/','help/':'/help/','help/#contact':'/help/#contact'}]];
  for(const [slug,source,links] of routes){
    const page=read(path.join(dir,'out',slug,'index.html'));
    let expected=source;
    for(const [from,to] of Object.entries(links)){
      assert.ok(source.includes('href="'+from+'"'));
      expected=expected.replace('href="'+from+'"','href="'+to+'"');
    }
    assert.doesNotMatch(source,/site-menu|site-footer/);
    assert.match(page,/<details class="site-menu"><summary>메뉴<\/summary>/);
    assert.match(page,/@media\s*\(max-width:800px\)[^{]*\{[^@]*\.site-menu\s*\{\s*display:block/);
    const menus=[...page.matchAll(/<nav class="site-links"[^>]*>(.*?)<\/nav>/gs)];
    assert.equal(menus.length,2);
    for(const [,menu] of menus){
      for(const [href,label] of [['/#service','운영 대행 소개'],['/promo/','홍보 도구'],['/rental-calculator/','매출 계산기'],['/partners','관리 화면 체험'],['/help/','도움말']]){
        const current=href==='/'+slug+'/'?' aria-current="page"':'';
        assert.ok(menu.includes('<a href="'+href+'"'+current+'>'+label+'</a>'));
      }
    }
    const footer=page.match(/<footer class="site-footer">(.*?)<\/footer>/s)?.[1];
    assert.ok(footer);
    for(const text of ['카고로 운영자','cargoro.bpo@gmail.com','href="/legal/terms">이용약관','href="/legal/privacy">개인정보 처리방침','href="/help/#contact">고객센터 문의'])
      assert.ok(footer.includes(text));
    const stripped=page.replace(/<style id="site-style">.*?<\/style>\n/s,'')
      .replace(/<nav class="site-links".*?<\/details>/s,'')
      .replace(/<footer class="site-footer">.*?<\/footer>\n/s,'');
    assert.equal(stripped,expected.replace('<a href="/rental-calculator/">빈 날 매출 계산하기</a>',''));
    assert.match(page,/<header>\s*<a [^>]*href="\/"[^>]*>\s*<svg/);
    assert.doesNotMatch(page,/github\.io/i);
    if(slug==='promo')assert.doesNotMatch(page,/빈 날 매출 계산하기/);
  }
  for(const bad of [calc.replace('href="help/"','href="missing/"'),calc+'github.io']){
    fs.writeFileSync(path.join(dir,'index.html'),bad);
    assert.notEqual(build('bad').status,0);
    assert.ok(!fs.existsSync(path.join(dir,'bad/promo/index.html')));
  }
});

test('sample labels, calculator link and full width offer',()=>{
  assert.ok(promo.includes('aria-label="예시 업체의 카니발 홍보 이미지"'));
  assert.ok(promo.includes('<figcaption>예시 업체의 홍보 이미지</figcaption>'));
  assert.ok(promo.includes('예시 업체의 홍보 글과 이미지'));
  assert.match(promo,/header a\s*\{[^}]*text-decoration:none/);
  assert.doesNotMatch(calc,/\.offer\s*\{[^}]*max-width/);
});
