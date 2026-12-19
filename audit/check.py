"""Independent extraction, verification and optional comparison with the read-only source."""
import json, re, hashlib, zipfile, sys
from pathlib import Path
from xml.etree import ElementTree as ET
root=Path(__file__).resolve().parents[1]
doc=root/'audit/pool.docx'
if not doc.exists():
    from urllib.request import urlopen
    with urlopen('https://ncvec.org/downloads/2026-2030%20Technician%20Pool%20and%20Syllabus%20Public%20Release%20Feb%2019%202026.docx',timeout=45) as source:
        data=source.read(1000000)
    if hashlib.sha256(data).hexdigest()!='c3bb9ebf46730a9812ae854d12a93f07b7a38f521441e51c451e917ccb9e3a54':
        raise ValueError('Unexpected NCVEC reference. Review new releases before updating.')
    doc.write_bytes(data)
def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()
assert digest(doc)=='c3bb9ebf46730a9812ae854d12a93f07b7a38f521441e51c451e917ccb9e3a54'
ns='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
tree=ET.fromstring(zipfile.ZipFile(doc).read('word/document.xml'))
rows=[''.join(t.text or '' for t in p.iter(ns+'t')).strip() for p in tree.iter(ns+'p')]
rows=list(filter(bool,rows))
official={}
for i,h in enumerate(rows):
    m=re.match(r'^(T\d[A-Z]\d\d)\s*\(([ABCD])\)(.*)',h)
    if not m: continue
    id,key,ref=m.groups()
    assert id not in official
    prompt=rows[i+1]
    choices=rows[i+2:i+6]
    for letter,choice in zip('ABCD',choices):
        assert choice.startswith(letter+'.'), (id,choice)
    assert rows[i+6].startswith('~~')
    item=dict(id=id,question=prompt,options=[c[2:].strip() for c in choices],correctAnswer=key,ref=ref.strip())
    fig=re.search(r'figure T-([123])',prompt,re.I)
    if fig: item['figure']='/t'+fig[1]+'.jpg'
    official[id]=item
for i in (6,8,10,12): assert official[rows[i][:5]]['question']==rows[i+1]
assert len(official)==409 and len({id[:3] for id in official})==35 and sum('figure' in x for x in official.values())==12
mobile=Path(sys.argv[1])/'my-study-app' if len(sys.argv)>1 else None
for i,sha in enumerate(['7e5f000404feeae942c625a773f0a02c3ee3b5bafda2218d6b8b0d3653288462','36313bc65ea22bd483e9b0ff2cd8e7dbce3784e2b009046879d8e5959cc9ebf7','6db1d838f067ecd00a1ee8ad1e396c9e4d4415cfbc75764169a7bc868e44dc52'],1):
    assert digest(root/f'public/t{i}.jpg')==sha
    if mobile: assert digest(mobile/f'public/figures/technician-t{i}.jpg')==sha
data=root/'app/questions.json'
edits = dict(line.split(" ", 1) for line in (root/"audit/edits.txt").read_text().splitlines())
web = json.loads(data.read_text())
assert len(edits) == 96
assert digest(root/"audit/97.xml")=="11c4c77917aa909b95dd501766970f4abcf343cf2d07686f364df9be5cb117fb"
sections = {el.get("N") for el in ET.parse(root/"audit/97.xml").iter("DIV8")}
for ref in official.values():
    for section in re.findall(r"97\.\d+",ref["ref"]):
        assert section in sections, (ref["id"], section)
def compare(pool, source):
    assert len(pool)==409 and {q["id"] for q in pool}==official.keys()
    for q in pool:
        row=official[q["id"]]
        assert q["explanation"].strip()
        if source:
            q["ref"]=row["ref"]
            if "figure" in q: q["figure"]=q["figure"].replace("/figures/technician-","/")
        for k in (*row.keys(),"figure"):
            assert row.get(k)==q.get(k), (q["id"],k,row.get(k),q.get(k))
compare(web,False)
after={x["id"]:x["explanation"] for x in web}
assert all(after[id]==text for id,text in edits.items())
if mobile:
    original=json.loads((mobile/"app/ham_radio_questions.json").read_text())
    compare(original,True)
    assert {q["id"] for q in original if q["explanation"]!=after[q["id"]]}==edits.keys()
    print("Mobile comparison passed. 96 edited explanations and 313 retained.")
print("Checked 409 IDs, prompts and keys, 1,636 options, 4 errata, 12 references, 3 JPEG digests and Part 97 section existence.")
