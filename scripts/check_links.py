"""Check the public site's external links without third-party Python dependencies.

HTTP 404/410 are broken links. Authentication, bot blocking, timeouts, and rate
limits are inconclusive and never labeled dead. Known-unavailable sources are
reported separately and must not be silent clickable links in the HTML.
"""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
import argparse, concurrent.futures, datetime, json, time, urllib.error, urllib.request

ROOT=Path(__file__).resolve().parents[1]
KNOWN={'https://github.com/hongji-wu/pSSL':'Cited repository returned 404 on 2026-12-04; shown as unavailable.'}
class Links(HTMLParser):
    def __init__(self): super().__init__(); self.urls=[]
    def handle_starttag(self,tag,attrs):
        if tag=='a':
            href=dict(attrs).get('href','')
            if href.startswith(('https://','http://')): self.urls.append(href.split('#')[0])
def collect():
    urls={}
    for p in ROOT.rglob('*.html'):
        if '.cache' in p.parts: continue
        parser=Links();parser.feed(p.read_text(encoding='utf8'))
        for u in parser.urls: urls.setdefault(u,[]).append(p.relative_to(ROOT).as_posix())
    for u in KNOWN:urls.setdefault(u,[])
    return urls
def check(item):
    url,pages=item;code=None;error='';final=url
    for attempt in range(2):
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'Cross-population-PRS-public-link-check/2.0 (+https://biostatpzeng.github.io/cross-population-prs/)'})
            with urllib.request.urlopen(req,timeout=18) as r: code=r.status;final=r.url;r.read(256)
            break
        except urllib.error.HTTPError as exc:
            code=exc.code;error=str(exc)
            if code in [429,500,502,503,504] and attempt==0: time.sleep(1);continue
            break
        except Exception as exc:
            error=type(exc).__name__+': '+str(exc)
            if attempt==0:continue
    status='ok' if code and 200<=code<400 else 'broken' if code in [404,410] else 'inconclusive'
    if url in KNOWN and not pages:status='known-unavailable' if code in [404,410] else 'known-source-needs-review'
    return {'url':url,'status':status,'http':code,'final_url':final,'pages':sorted(set(pages)),'note':KNOWN.get(url,error)}
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--output',type=Path,default=ROOT/'link-check-report.json');ap.add_argument('--workers',type=int,default=10);args=ap.parse_args()
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:rows=list(pool.map(check,collect().items()))
    counts={s:sum(r['status']==s for r in rows) for s in sorted({r['status'] for r in rows})}
    report={'checked_at_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'counts':counts,'links':rows}
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps(counts))
    for r in rows:
        if r['status']=='broken':print('BROKEN',r['http'],r['url'])
    raise SystemExit(1 if counts.get('broken') else 0)
