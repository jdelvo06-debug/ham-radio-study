"""Public, read-only Technician release check. Never accepts a URL from the CLI."""
from argparse import ArgumentParser
from datetime import datetime, timezone
from hashlib import sha256
from html.parser import HTMLParser
from io import BytesIO
from itertools import groupby
import json
from pathlib import Path
import re
from subprocess import run
from urllib.parse import quote, urljoin, urlsplit
from xml.etree import ElementTree
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
SOURCE = "https://www.ncvec.org/index.php/2026-2030-technician-question-pool"
ID = re.compile(r"^(T\d[A-Z]\d\d)\s*\([ABCD]\)")
DATE = re.compile(r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d\d?,? 20\d\d|\b20\d\d-\d\d-\d\d\b", re.I)


POOL_NOTICE = re.compile(
    r"errata|withdraw|replac|correct|release|diagram|figure|T\d[A-Z]\d\d", re.I)
# Look for the subject and action separately. Dates, class names and auxiliary
# verbs can come between them in either order. Committee headings are noise.
POOL_SUBJECT = re.compile(r"\bpool\b(?!\s+(?:committee|contacts?|coordinator)\b)", re.I)
CONTACT_DETAIL = re.compile(r"\b(?:contacts?|e-?mail|address(?:es)?|phone|telephone|fax)\b|@", re.I)
POOL_CHANGE = re.compile(
    r"\b(?:new|updates?|updated|revis(?:ed?|ions?)|amend(?:ed|ments?)?|changes?|changed)\b", re.I)


# Block boundaries end a paragraph. A line break can just wrap a sentence.
BLOCKS = {"p", "li", "tr", "div", "h1", "h2", "h3", "h4", "h5", "h6"}
CONTACT_HEADING = re.compile(r"(?:^|[\r\n])\s*Committee\s+Contacts\b:?", re.I)
SENTENCE_END = re.compile(
    r"\n|[.!?;]+(?=\s|$)"
    r"|[\s,:–—-]+(?:please\s+)?(?=(?:contact|e-?mail|phone)\s+(?:us|the|our|your|a|an)\b)", re.I)
# Do not separate a date from its year or split a year range.
CLAUSE_BREAK = re.compile(r"(,\s+(?!\d{4}\b)|\s+[–—-]\s+)")
CONTACT_MODIFIER = re.compile(r"(?:corrected|replaced|updated|revised|new)", re.I)
NOTICE_TOPIC = re.compile(
    r"\b(?:pool|questions?|answers?|figures?|diagrams?|errata|release|T\d[A-Z]\d\d)\b", re.I)
DATE_CLAUSE = re.compile(
    r"(?:effective|as of|dated|on)?\s*(?:" + DATE.pattern + r")\s*:?", re.I)


def without_contacts(sentence):
    # Captured separators occupy odd positions. Preserve punctuation between
    # retained fragments so adding a phone line cannot change a notice ID.
    parts = CLAUSE_BREAK.split(sentence)
    run = []
    for i in range(0, len(parts), 2):
        if CONTACT_DETAIL.search(parts[i]):
            if run:
                yield "".join(run)
                run.clear()
        else:
            if run:
                run.append(parts[i - 1])
            run.append(parts[i])
    if run:
        yield "".join(run)


def notice_clauses(tail):
    """Keep notice text independent of the contacts before or after it."""
    for sentence in SENTENCE_END.split(tail):
        # Only use soft boundaries to isolate contact details. For example,
        # a subject, a date and a predicate may occupy different lines.
        if not CONTACT_DETAIL.search(sentence):
            yield sentence
            continue
        # A contact line must not consume the preceding wrapped prose. Keep
        # names and dates on the contact line out of the notice digest.
        lines = sentence.split("\r")
        for contact, group in groupby(lines, key=lambda line: bool(CONTACT_DETAIL.search(line))):
            if contact:
                for line in group:
                    for fragment in without_contacts(line):
                        if NOTICE_TOPIC.search(fragment):
                            yield fragment
            else:
                text = " ".join(group)
                # A modifier wrapped away from its contact field isn't a notice.
                if not CONTACT_MODIFIER.fullmatch(DATE.sub("", text).strip(" :-–—")):
                    yield text


def release_text(raw):
    sections = CONTACT_HEADING.split(raw)
    kept = [sections[0]]
    for section in sections[1:]:
        # A notice marker starts a passage. Its details can span sentences
        # and paragraphs without repeating a keyword or question ID.
        clauses = [s.strip() for s in notice_clauses(section) if s.strip()]
        for i, clause in enumerate(clauses):
            if POOL_NOTICE.search(clause) or (POOL_SUBJECT.search(clause) and POOL_CHANGE.search(clause)):
                if i and DATE_CLAUSE.fullmatch(clauses[i - 1]):
                    kept.append(clauses[i - 1])
                kept.extend(clauses[i:])
                break
    return " ".join(" ".join(kept).split())


class Article(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.text = []
        self.links = set()
        self.closed = False
        self.hidden = False
        self.in_footer = False

    def handle_starttag(self, tag, attrs):
        if tag == "footer":
            self.in_footer = True
        if self.in_footer:
            return
        attrs = dict(attrs)
        if tag == "div":
            if self.depth or "com-content-article__body" in attrs.get("class","").split():
                self.depth += 1
        if not self.depth:
            return
        if tag in ("script","style"):
            self.hidden = True
        if tag in BLOCKS:
            self.text.append("\n")
        elif tag == "br":
            self.text.append("\r")
        if tag in ("a","img"):
            path = attrs.get("href") or attrs.get("src")
            if not path:
                return
            u = urlsplit(urljoin(SOURCE,path))
            if u.netloc.lower() not in ("www.ncvec.org","ncvec.org") or u.scheme not in ("http","https"):
                return
            if u.path.startswith("/downloads/") or re.search(r"errata|technician|withdraw|correction",u.path,re.I):
                self.links.add("https://ncvec.org"+quote(u.path,safe="/%")+("?"+u.query if u.query else ""))

    def handle_endtag(self,tag):
        if self.in_footer:
            if tag == "footer":
                self.in_footer = False
            return
        if tag in ("script","style"):
            self.hidden = False
        if self.depth and tag in BLOCKS:
            self.text.append("\n")
        if tag == "div" and self.depth:
            self.depth -= 1
            if not self.depth:
                self.closed = True

    def handle_data(self,text):
        if self.depth and not self.hidden and not self.in_footer:
            # Treat source line wraps like spaces within one rendered paragraph.
            self.text.append(re.sub(r"\s+", " ", text))


def article(data):
    parser = Article()
    parser.feed(data.decode("utf8"))
    parser.close()
    text = release_text("".join(parser.text))
    if not parser.closed or not parser.links or "technician" not in text.lower():
        raise ValueError("Unrecognized Technician release page")
    return {"notice":digest(text.encode()),"dates":sorted(set(DATE.findall(text))),
            "links":sorted(parser.links),
            "mentions":sorted(set(re.findall(r"\bT\d[A-Z]\d\d\b", text)))}


def fetch(url):
    # No cookies, curl config, redirect following or automatic link discovery.
    proc = run(["curl","-q","--proto","=https","-fsS","--max-time","25",
                "--max-filesize","12000000","-w","%{http_code}",url],
               capture_output=True,timeout=30)
    if proc.returncode or proc.stdout[-3:] != b"200":
        raise ValueError("Public source unavailable (curl %s, HTTP %s)" %
                         (proc.returncode,proc.stdout[-3:].decode("ascii","replace")))
    return proc.stdout[:-3]


def questions(lines):
    found = {}
    for i,row in enumerate(lines):
        match = ID.match(row)
        if match:
            key = match[1]
            if key in found or len(lines[i:i+6]) != 6:
                raise ValueError("Incomplete or duplicate question")
            found[key] = lines[i:i+6]
    if not found:
        raise ValueError("No questions recognized")
    return found


def document(data):
    with ZipFile(BytesIO(data)) as doc:
        entry = doc.getinfo("word/document.xml")
        if entry.file_size > 12_000_000:
            raise ValueError("Document exceeds review limit")
        xml = doc.read(entry)
        if b"<!DOCTYPE" in xml:
            raise ValueError("Unexpected document type")
        ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        lines = ["".join(t.text or "" for t in p.iter(ns+"t")).strip()
                 for p in ElementTree.fromstring(xml).iter(ns+"p")]
        return questions([line for line in lines if line])


def digest(data):
    return sha256(data).hexdigest()


def check(base, read=fetch, previous=None):
    report = {"source":SOURCE, "checked":datetime.now(timezone.utc).isoformat(),
              "baseline_dates":base["dates"],"changes":[],"failures":[]}
    changes = report["changes"]
    try:
        current = article(read(SOURCE))
        report["dates"] = current["dates"]
        report["links"] = current["links"]
        if current["notice"] != base["notice"]:
            changes.append({"kind":"release or errata notice","source":SOURCE,
                            "mentioned_ids":current["mentions"], "digest":current["notice"]})
        for kind,links in [("new or replacement link",set(current["links"])-set(base["links"])),
                           ("removed link",set(base["links"])-set(current["links"]))]:
            changes.extend({"kind":kind,"source":url} for url in sorted(links))
    except Exception as exc:
        report["failures"].append({"source":SOURCE,"reason":str(exc)})
    for url,expected in base["files"].items():
        try:
            if not url.startswith("https://ncvec.org/downloads/"):
                raise ValueError("Unexpected baseline source")
            data = read(url)
            magic = {".pdf":b"%PDF-", ".jpg":b"\xff\xd8\xff", ".docx":b"PK"}
            if not data.startswith(magic[Path(url).suffix]):
                raise ValueError("Unexpected document format")
            actual = digest(data)
            if expected == actual:
                continue
            item = {"kind":"figure" if "diagram" in url.lower() else "pool file",
                    "source":url, "before":expected, "after":actual}
            changes.append(item)
            if url == base["corrected"]:
                old = questions((ROOT/"official.txt").read_text().splitlines())
                new = document(data)
                item["question_ids"] = sorted(k for k in old.keys() | new.keys() if old.get(k)!=new.get(k))
        except Exception as exc:
            report["failures"].append({"source":url,"reason":str(exc)})
    key = digest(json.dumps(changes,sort_keys=True).encode()) if changes else None
    report["notice_id"] = key
    report["status"] = ("incomplete" if report["failures"] else "unchanged" if not changes
                        else "duplicate" if previous == key else "human_review")
    return report


if __name__ == "__main__":
    cli = ArgumentParser(description=__doc__)
    cli.add_argument("--dry-run",action="store_true",required=True)
    cli.add_argument("--previous",help="Notice ID from the prior complete review")
    args = cli.parse_args()
    result = check(json.loads((ROOT/"technician-baseline.json").read_text()),previous=args.previous)
    print(json.dumps(result,indent=2))
    raise SystemExit(2 if result["failures"] else 0)
