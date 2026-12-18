#!/usr/bin/env python3
"""Extract WordPress photo metadata and optionally download original media.
Python 3.10+, no external dependencies. Does not modify WordPress.
"""
import argparse, collections, concurrent.futures, json, re, pathlib, sys
import urllib.request, urllib.parse, xml.etree.ElementTree as ET

NS = {"w": "http://wordpress.org/export/1.2/", "c": "http://purl.org/rss/1.0/modules/content/", "e": "http://wordpress.org/export/1.2/excerpt/"}
CORE = {"landscapes", "urban", "wildlife", "abstract"}
HOST = "www.fauxtaux.co.uk"

def val(item, key, default=""):
    return item.findtext(key, default=default, namespaces=NS) or default

def meta(item):
    return {val(m, "w:meta_key"): val(m, "w:meta_value") for m in item.findall("w:postmeta", NS)}

def photo_path(url):
    u = urllib.parse.urlsplit(url)
    prefix = "/wp-content/uploads/"
    if u.hostname not in (HOST, "fauxtaux.co.uk") or not u.path.startswith(prefix):
        raise ValueError("Unexpected upload URL: " + url)
    path = pathlib.PurePosixPath(urllib.parse.unquote(u.path[len(prefix):]))
    if not path.parts or path.is_absolute() or ".." in path.parts:
        raise ValueError("Unsafe upload path")
    return str(path)

def field(raw, key):
    match = re.search(r's:\d+:"' + re.escape(key) + r'";(?:s:\d+:"([^"]*)"|[id]:([^;]+));', raw)
    return (match.group(1) if match.group(1) is not None else match.group(2)) if match else None

def number(s):
    try:
        n = float(s)
        return int(n) if n.is_integer() else n
    except (ValueError, TypeError):
        return None

def unique(items):
    return list(dict.fromkeys(items))

def extract(xml, root):
    items = ET.parse(xml).findall("./channel/item")
    pages = {int(val(x,"w:post_id")):x for x in items if val(x,"w:post_type")=="page"}
    photos = {}
    urls = {}
    for x in items:
        if val(x,"w:post_type")!="attachment":
            continue
        ident = int(val(x,"w:post_id"))
        url = val(x,"w:attachment_url")
        path = photo_path(url)
        m = meta(x)
        raw = m.get("_wp_attachment_metadata","")
        exif = raw.split('"image_meta";',1)[-1] if '"image_meta";' in raw else ""
        parent = int(val(x,"w:post_parent","0"))
        photos[ident] = dict(id=ident, title=val(x,"title"), slug=val(x,"w:post_name"),
            caption=val(x,"e:encoded"), description=val(x,"c:encoded"),
            alt= m.get("_wp_attachment_image_alt",""), originalUrl=url,
            src="/photos/"+path, width=number(field(raw,"width")), height=number(field(raw,"height")),
            camera=field(exif,"camera") or None, iso=number(field(exif,"iso")),
            aperture=number(field(exif,"aperture")), shutterSpeed=number(field(exif,"shutter_speed")),
            focalLength=number(field(exif,"focal_length")), captureTimestamp=number(field(exif,"created_timestamp")) or None,
            parentPageId=parent or None, parentPage=val(pages[parent],"title") if parent in pages else None,
            menuOrder=int(val(x,"w:menu_order","0")), categories=[], featured=False)
        urls[path]=ident

    galleries=[]
    issues=[]
    featured=[]
    for ident,x in pages.items():
        slug=val(x,"w:post_name")
        status=val(x,"w:status")
        title=val(x,"title")
        builder=meta(x).get("_themify_builder_settings","")
        raw=val(x,"c:encoded")+"\n"+builder
        groups=[]
        heading=None
        # Preserve builder ordering and section headings, not its obsolete layout.
        pattern=r'"mod_title_text";s:\d+:"([^"]*)"|\[gallery\b[^\]]*\]'
        for match in re.finditer(pattern,raw):
            if match.group(1) is not None:
                heading=match.group(1)
                continue
            shortcode=match.group(0)
            idmatch=re.search(r'\bids=["\']([\d,\s]+)["\']',shortcode)
            if not idmatch:
                issues.append({"page":slug,"unparsedShortcode":shortcode})
                continue
            original=[int(i) for i in idmatch[1].split(",") if i.strip()]
            good=[i for i in original if i in photos]
            missing=[i for i in original if i not in photos]
            groups.append({"heading":heading,"photoIds":good,"missingIds":missing})
        gallery_ids=unique(i for g in groups for i in g["photoIds"])
        missing=unique(i for g in groups for i in g["missingIds"])
        if slug=="home" and status=="publish":
            for url in re.findall(r'https?://[^"\s;]+/wp-content/uploads/[^"\s;]+',builder):
                p=photo_path(url)
                if p in urls:
                    featured.append(urls[p])
                else:
                    issues.append({"page":slug,"unmatchedUrl":url})
        if not groups:
            children=sorted((p for p in photos.values() if p["parentPageId"]==ident),key=lambda p:p["menuOrder"])
            gallery_ids=[p["id"] for p in children]
        if gallery_ids or missing:
            galleries.append(dict(id=ident,slug=slug,title=title,status=status,
                type="thematic" if slug in CORE else "legacy",
                photoIds=gallery_ids,missingIds=missing,groups=groups,
                associationSource="gallery shortcodes" if groups else "attachment parent (not proof of display)"))
            if status=="publish" and slug in CORE:
                for i in gallery_ids:
                    photos[i]["categories"].append(slug)
            if missing:
                issues.append({"page":slug,"missingIds":missing})
    featured=unique(featured)
    for i in featured:
        photos[i]["featured"]=True
    core=unique(i for g in galleries if g["status"]=="publish" and g["slug"] in CORE for i in g["photoIds"])
    published=unique([*featured,*(i for g in galleries if g["status"]=="publish" for i in g["photoIds"])])
    data=root/"src/data"
    data.mkdir(parents=True,exist_ok=True)
    def write(name,obj):
        (data/name).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    write("photos.json",list(photos.values()))
    write("galleries.json",galleries)
    write("featured.json",featured)
    report={"mediaCount":len(photos),"featuredCount":len(featured),"coreGalleryPhotoCount":len(core),
        "publishedPhotoCount":len(published),"galleries":[{k:g[k] for k in ["title","slug","status","associationSource"]}|{"resolved":len(g["photoIds"]),"missing":len(g["missingIds"])} for g in galleries],
        "issues":issues}
    write("migration-report.json",report)
    return photos,published,report

def download(photo, root):
    url=photo["originalUrl"]
    path=root/"public/photos"/photo_path(url)
    path.parent.mkdir(parents=True,exist_ok=True)
    def valid(blob):
        return blob.startswith(b"\xff\xd8\xff") if path.suffix.lower() in (".jpg",".jpeg") else blob.startswith(b"\x89PNG\r\n\x1a\n")
    if path.exists() and valid(path.read_bytes()[:16]):
        return photo["id"],"existing",None
    error=None
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"FauxTaux migration/1.0"})
            with urllib.request.urlopen(req,timeout=25) as response:
                blob=response.read()
            if not valid(blob):
                raise ValueError("Response is not a JPEG/PNG")
            temp=path.with_suffix(path.suffix+".part")
            temp.write_bytes(blob)
            temp.replace(path)
            return photo["id"],"downloaded",None
        except Exception as e:
            error=str(e)
    return photo["id"],"failed",error

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("xml",type=pathlib.Path)
    parser.add_argument("--output",type=pathlib.Path,default=pathlib.Path("."))
    parser.add_argument("--download",choices=["published","all"],help="Download originals (default: metadata only)")
    parser.add_argument("--workers",type=int,default=4)
    args=parser.parse_args()
    photos,published,report=extract(args.xml,args.output)
    print(json.dumps({k:v for k,v in report.items() if k not in ("issues","galleries")},indent=2))
    if args.download:
        chosen=published if args.download=="published" else list(photos)
        with concurrent.futures.ThreadPoolExecutor(max_workers=max(1,min(args.workers,8))) as pool:
            results=[]
            for count,result in enumerate(pool.map(lambda i:download(photos[i],args.output),chosen),1):
                results.append(result)
                if count%20==0 or count==len(chosen):
                    print(f"{count}/{len(chosen)} assets checked",flush=True)
        counts=dict(collections.Counter(r[1] for r in results))
        failures=[{"id":i,"url":photos[i]["originalUrl"],"error":e} for i,s,e in results if s=="failed"]
        (args.output/"src/data/download-report.json").write_text(json.dumps({"counts":counts,"failures":failures},indent=2)+"\n")
        print(counts)
        return 1 if failures else 0
    return 0

if __name__=="__main__":
    sys.exit(main())
