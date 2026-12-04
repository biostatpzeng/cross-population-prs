"""Build the complete offline edition; raw manuscript sources are not required."""
from pathlib import Path
from lxml import html, etree
from PIL import Image
from urllib.parse import urlsplit, unquote
import argparse, base64, concurrent.futures, hashlib, io, json, re, urllib.request

SITE = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
def encoded(data): return base64.b64encode(data).decode('ascii')
def js(value): return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('<', '\u003c').replace('\u2028', '\u2028').replace('\u2029', '\u2029')
def serial(el): return etree.tostring(el, method='html', encoding='unicode', with_tail=False)
mime = {'.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json', '.tsv':'text/tab-separated-values;charset=utf-8', '.bib':'application/x-bibtex', '.txt':'text/plain;charset=utf-8'}
css = (SITE/'assets/site.css').read_text(encoding='utf8') + '\n' + (SITE/'assets/upgrade.css').read_text(encoding='utf8')
cache = SITE/'.cache/offline-fonts.css'
if cache.exists():
    fontcss = cache.read_text(encoding='utf8')
else:
    font_url = re.search(r"@import url\('([^']+)'\);", css).group(1)
    request = urllib.request.Request(font_url, headers={'User-Agent':'Mozilla/5.0 AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'})
    with urllib.request.urlopen(request, timeout=30) as r: raw = r.read().decode('utf8')
    fontcss = '\n'.join(re.findall(r'/\* latin \*/\s*(@font-face\s*\{.*?\})',raw,re.S))
    if not fontcss: raise RuntimeError('No self-contained font definitions found')
    def fetch(url):
        with urllib.request.urlopen(url, timeout=30) as r: return url, 'data:font/woff2;base64,'+encoded(r.read())
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for url, data in pool.map(fetch, set(re.findall(r'url\((https[^)]+)\)',fontcss))): fontcss=fontcss.replace(url,data)
    cache.parent.mkdir(exist_ok=True); cache.write_text(fontcss, encoding='utf8')
css = re.sub(r'@import[^;]+;',lambda _:fontcss,css,count=1)
pages, assets, shared, aliases = {}, {}, {}, {}
catalog = json.loads((SITE/'data/catalog.json').read_text(encoding='utf8'))
def register(path):
    rel = path.relative_to(SITE).as_posix()
    if rel in aliases: return aliases[rel]
    match = re.fullmatch(r'figure-([12])(?:-thumb)?\.(?:png|webp)', path.name)
    if match:
        key='figure-'+match.group(1)+'.webp'
        if key not in assets:
            im=Image.open(SITE/'assets'/('figure-'+match.group(1)+'.png')).convert('RGB')
            im.thumbnail((1800,1800),Image.Resampling.LANCZOS)
            buf=io.BytesIO();im.save(buf,format='WEBP',quality=92,method=6)
            assets[key]={'type':'image/webp','data':encoded(buf.getvalue()),'name':key}
    elif rel=='data/catalog.json':
        key=rel;assets[key]={'type':'application/json','kind':'catalog','name':'catalog.json'}
    else:
        key=rel;assets[key]={'type':mime.get(path.suffix,'application/octet-stream'),'data':encoded(path.read_bytes()),'name':path.name}
    aliases[rel]=key
    return key
for file in sorted(SITE.rglob('*.html')):
    if '.cache' in file.parts: continue
    key=file.relative_to(SITE).as_posix();doc=html.parse(str(file));body=doc.find('body')
    for el in body.xpath('.//img[@src]'):
        parsed=urlsplit(el.get('src'))
        if not parsed.scheme:
            p=(file.parent/unquote(parsed.path)).resolve()
            if p.is_file(): el.set('data-offline-image',register(p));el.attrib.pop('src',None)
    for el in body.xpath('.//a[@href]'):
        parsed=urlsplit(el.get('href'))
        if not parsed.scheme and parsed.path:
            p=(file.parent/unquote(parsed.path)).resolve()
            if p.is_file() and p.suffix!='.html':
                register(p)
                if p.name.startswith('figure-') and p.suffix=='.png':
                    el.text='Download offline figure (WebP, up to 1800 px) ↓'
                    el.set('download','figure-'+re.search(r'figure-(\d)',p.name).group(1)+'.webp')
                    original=html.fragment_fromstring('<a class="small" target="_blank" rel="noopener">Original-resolution PNG (requires internet) ↗</a>')
                    original.set('href','https://biostatpzeng.github.io/cross-population-prs/'+p.relative_to(SITE).as_posix());el.addnext(original)
    for el in body.xpath('./header | ./footer | ./div[@id="compare-tray"] | .//details[contains(@class,"note-details")]'):
        text=serial(el);ident=hashlib.sha256(text.encode()).hexdigest()[:16];shared[ident]=text
        stub=html.fragment_fromstring('<template data-shared="'+ident+'"></template>');stub.tail=el.tail;el.getparent().replace(el,stub)
    pages[key]={'title':doc.findtext('.//title'),'base':body.get('data-base',''),'body':''.join(serial(c)+(c.tail or '') for c in body)}
app=(SITE/'assets/app-v2.js').read_text(encoding='utf8')
decision=(SITE/'assets/decision.js').read_text(encoding='utf8')
assert '</script' not in (app+decision).lower()
router=r'''
const PAGES=__PAGES__,SHARED=__SHARED__,ASSETS=__ASSETS__,ALIASES=__ALIASES__;
window.PRS_DATA=__CATALOG__;
__DECISION__
const nativeHistory=window.history;let current='index.html';
const fallbackStorage={};const storage={getItem(k){try{return window.sessionStorage.getItem(k)}catch{return fallbackStorage[k]??null}},setItem(k,v){try{window.sessionStorage.setItem(k,v)}catch{fallbackStorage[k]=String(v)}}};
function parseRoute(input){const u=new URL(input,'https://offline.local/'+current);return {pathname:u.pathname,search:u.search,hash:u.hash,href:u.href}}
function routeKey(r){return r.pathname.replace(/^\//,'')+r.search+r.hash}
const virtualHistory={replaceState(state,title,url){const loc=parseRoute(url);current=routeKey(loc);nativeHistory.replaceState(null,'','#/'+current)}};
function initializePage(location,history,sessionStorage){__APP__}
const assetURLs=new Map();
function assetURL(key){
 if(assetURLs.has(key))return assetURLs.get(key);const a=ASSETS[key];let bytes;
 if(a.kind==='catalog')bytes=JSON.stringify(window.PRS_DATA,null,2);else{const bin=atob(a.data);bytes=Uint8Array.from(bin,c=>c.charCodeAt(0))}
 const url=URL.createObjectURL(new Blob([bytes],{type:a.type}));assetURLs.set(key,url);return url;
}
function render(route){
 const loc=parseRoute('/'+(route||'index.html').replace(/^\//,''));let key=loc.pathname.replace(/^\//,'');if(!key||key.endsWith('/'))key+='index.html';if(key.startsWith('cross-population-prs/'))key=key.slice(21);
 const p=PAGES[key];if(!p){document.body.textContent='This page is not included in the offline edition.';return}
 current=key+loc.search+loc.hash;document.title=p.title+' — Offline';document.body.dataset.base=p.base;document.body.innerHTML=p.body;
 document.querySelectorAll('template[data-shared]').forEach(el=>el.outerHTML=SHARED[el.dataset.shared]);
 document.querySelectorAll('[data-offline-image]').forEach(el=>el.src=assetURL(el.dataset.offlineImage));
 initializePage({pathname:'/'+key,search:loc.search,hash:loc.hash},virtualHistory,storage);
 document.body.dataset.offlineReady='false';requestAnimationFrame(()=>{const id=decodeURIComponent(loc.hash.slice(1));if(id)document.getElementById(id)?.scrollIntoView({behavior:'instant'});else window.scrollTo({top:0,left:0,behavior:'instant'});document.body.dataset.offlineReady=key});
}
document.addEventListener('click',event=>{
 const a=event.target.closest('a[href]');if(!a)return;const href=a.getAttribute('href');if(!href||/^(?:https?:|mailto:|tel:|data:|blob:)/i.test(href))return;
 const loc=parseRoute(href);let path=loc.pathname.replace(/^\//,'');if(path.startsWith('cross-population-prs/'))path=path.slice(21);
 if(ALIASES[path]){event.preventDefault();const key=ALIASES[path],asset=ASSETS[key],url=assetURL(key);if(a.hasAttribute('download')){const link=document.createElement('a');link.href=url;link.download=asset.name;link.click()}else window.open(url,'_blank','noopener');return}
 if(PAGES[path]){event.preventDefault();const route=path+loc.search+loc.hash;if(route===current)render(route);else window.location.hash='/'+route}
});
window.addEventListener('hashchange',()=>render(location.hash.startsWith('#/')?location.hash.slice(2):'index.html'));
render(location.hash.startsWith('#/')?location.hash.slice(2):'index.html');
'''
for key,value in [('__PAGES__',js(pages)),('__SHARED__',js(shared)),('__ASSETS__',js(assets)),('__ALIASES__',js(aliases)),('__CATALOG__',js(catalog)),('__DECISION__',decision),('__APP__',app)]: router=router.replace(key,value)
favicon='data:image/svg+xml;base64,'+encoded((SITE/'assets/favicon.svg').read_bytes())
result='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cross-population PRS — Offline</title><link rel="icon" href="'+favicon+'"><style>'+css+'</style></head><body><noscript>Enable JavaScript to use the offline website.</noscript><script>'+router+'</script></body></html>'
target=args.output.resolve();temp=target.with_name(target.stem+'.tmp.html');temp.write_text(result,encoding='utf8');temp.replace(target)
print(json.dumps({'file':str(target),'size_mb':round(target.stat().st_size/1024**2,2),'pages':len(pages),'shared_fragments':len(shared),'assets':len(assets),'image_mimes':[a['type'] for a in assets.values() if a['type'].startswith('image/')]}))
