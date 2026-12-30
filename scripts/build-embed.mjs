import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const output=process.argv[2];
if (!output) throw new Error('Usage: node scripts/build-embed.mjs <output directory>');
const root=fileURLToPath(new URL('../',import.meta.url));
if (resolve(output)===resolve(root)) throw new Error('Choose a separate output directory');

/** @type {[string,string,Record<string,string>][]} */
const pages=[
  ['promo','promo/index.html',{'../':'/','../index.html':'/rental-calculator/'}],
  ['rental-calculator','index.html',{'./':'/','promo/':'/promo/','help/':'/help/','help/#contact':'/help/#contact'}]
];

const menu=[
  ['/#service','운영 대행 소개'],['/promo/','홍보 도구'],['/rental-calculator/','매출 계산기'],
  ['/partners','관리 화면 체험'],['/help/','도움말']
];
const footer='<footer class="site-footer">카고로 운영자 <!--email_off--><a href="mailto:cargoro.bpo@gmail.com">cargoro.bpo@gmail.com</a><!--/email_off-->'+
  '<a href="/legal/terms">이용약관</a><a href="/legal/privacy">개인정보 처리방침</a>'+
  '<a href="/help/#contact">고객센터 문의</a>'+
  '<small>무료 베타에서는 홍보 도구, 매출 계산기, 관리 화면 체험을 제공해요. 다른 기능은 순서대로 열어요.</small></footer>';
const style=String.raw`<style id="site-style">
header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
.site-links,.site-footer{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:0;font-size:15px}
.site-links a,.site-footer a,.site-menu summary{display:flex;align-items:center;min-height:44px;padding:8px;color:var(--green);background:transparent;border:0;border-radius:8px;text-decoration:none;font-weight:650}
.site-links a[aria-current],.site-menu summary{background:var(--soft)}
.site-links a:hover,.site-footer a:hover,.site-menu summary:hover{color:var(--paper);background:var(--hover)}
.site-menu{display:none;padding:0;border:0}
.site-menu summary{display:list-item;cursor:pointer;text-align:right;line-height:28px}
.site-footer{border-top:1px solid var(--line);margin-top:32px;padding-top:16px;color:var(--muted)}
.site-footer small{width:100%;margin-top:4px;font-size:13px}
@media(max-width:800px){
  header{display:grid;align-items:start;grid-template-columns:minmax(0,1fr)}
  .brand,.site-menu{grid-area:1/1}
  .brand{justify-self:start;z-index:1}
  header>.site-links{display:none}
  .site-menu{display:block;width:100%}
  .site-menu summary{width:fit-content;margin-left:auto}
  .site-links{flex-direction:column;align-items:stretch}
  .site-footer{flex-direction:column;align-items:flex-start}
  .site-footer a{padding-inline:0}
}
</style>`;

/** @param {string} html @param {string} slug */
function addSiteLayout(html,slug) {
  const links=menu.map(([href,label])=>{
    const current=href==='/'+slug+'/'?' aria-current="page"':'';
    return '<a href="'+href+'"'+current+'>'+label+'</a>';
  }).join('');
  const nav='<nav class="site-links" aria-label="주요 메뉴">'+links+'</nav>';
  const header=nav+'<details class="site-menu"><summary>메뉴</summary>'+nav+'</details>';
  const shortcut='<a href="/rental-calculator/">빈 날 매출 계산하기</a>';
  const markers=[
    ['</head>',style+'\n</head>'],
    [(slug==='promo'?shortcut:'')+'</header>',header+'</header>'],
    ['</main>',footer+'\n</main>']
  ];
  for (const [marker,replacement] of markers) {
    if (html.split(marker).length!==2) throw new Error(slug+' expected exactly one '+marker);
    html=html.replace(marker,replacement);
  }
  return html;
}

// Validate both sources before writing either page.
const files=[];
for (const [slug,source,routes] of pages) {
  let html=await readFile(join(root,source),'utf8');
  for (const [from,to] of Object.entries(routes)) {
    const link='href="'+from+'"';
    if (html.split(link).length!==2) throw new Error(source+' expected exactly one '+link);
    html=html.replace(link,'href="'+to+'"');
  }
  html=addSiteLayout(html,slug);
  if (/github\.io/i.test(html)) throw new Error(source+' contains github.io');
  files.push({dir:join(output,slug),html});
}
for (const {dir,html} of files) {
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,'index.html'),html);
  console.log(join(dir,'index.html'));
}
