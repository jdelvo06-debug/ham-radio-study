import sys
from io import BytesIO
from pathlib import Path
import unittest
from xml.sax.saxutils import escape
from zipfile import ZipFile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"audit"))
import monitor as m

DOC = "https://ncvec.org/downloads/current.docx"
PHOTO = "https://ncvec.org/downloads/diagram.jpg"
PAGE = b"""<nav>Unrelated</nav><div class='com-content-article__body'><p>Technician release February 19, 2026</p>
<a href='http://ncvec.org/downloads/current.docx'>Pool</a>
<a href='/downloads/diagram.jpg'>Diagram</a></div>"""
FILES = {m.SOURCE:PAGE, DOC:b"PKtest",PHOTO:b"\xff\xd8\xffa"}
BASE = {**m.article(PAGE),"corrected":DOC,"files":{url:m.digest(FILES[url]) for url in [DOC,PHOTO]}}

def check(**changes):
    files = {**FILES,**changes}
    return m.check(BASE, files.__getitem__)

def contact_page(body):
    html = "<h3>Committee Contacts:</h3><p>" + body + "</p></div>"
    return PAGE.replace(b"</div>", html.encode())


def after_contacts(body, previous=None, baseline=BASE, **changes):
    files = {**FILES, m.SOURCE:contact_page(body), **changes}
    return m.check(baseline, files.__getitem__, previous)


class Review(unittest.TestCase):
    def test_changed_correction_detail(self):
        # Synthetic text and an in-memory accepted baseline, never the official pool.
        title = "May 2 2027: Correction to T2B01"
        original = title + ". The answer is B."
        accepted = {**BASE, **m.article(contact_page(original))}
        prior = after_contacts(original)["notice_id"]
        self.assertIsNotNone(prior)
        self.assertEqual(after_contacts(original, prior)["status"], "duplicate")
        self.assertEqual(after_contacts(original, baseline=accepted)["status"], "unchanged")
        for detail in [
            ". The answer is {}.",
            ".<br>The answer is {}.",
            "<br/>The answer is <strong>{}</strong>.",
            ".</p><p>The answer is {}.",
            "</p><ul><li>The answer is {}.</li></ul><p>",
        ]:
            for baseline, previous in [(BASE, prior), (accepted, None)]:
                with self.subTest(detail=detail, previous=previous):
                    same = after_contacts(title + detail.format("B"), previous, baseline)
                    self.assertEqual(same["status"], "duplicate" if previous else "unchanged")
                    updated = title + detail.format("C")
                    report = after_contacts(updated, previous, baseline)
                    self.assertEqual(report["status"], "human_review")
                    self.assertNotEqual(report["notice_id"], prior)
                    self.assertEqual(report["changes"][0]["mentioned_ids"], ["T2B01"])
                    self.assertEqual(report["dates"], accepted["dates"])
                    self.assertEqual(report["links"], accepted["links"])
                    repeated = after_contacts(updated, report["notice_id"], baseline)
                    self.assertEqual(repeated["status"], "duplicate")

    def test_correction_keeps_unlabelled_follow_up_text(self):
        start = "Correction to T2B01. Read the following.</p><p>Use the "
        for ending in [".", "<br>Phone: 555-0100", ". Contact the committee for details."]:
            with self.subTest(ending=ending):
                old = after_contacts(start + "first entry" + ending)
                changed = after_contacts(start + "second entry" + ending, old["notice_id"])
                self.assertEqual(changed["status"], "human_review")

    def test_correction_ignores_contact_and_footer_edits(self):
        original = "May 2 2027: Correction to T2B01. The answer is B."
        accepted = {**BASE, **m.article(contact_page(original))}
        prior = after_contacts(original)["notice_id"]
        for extra in [
            " Contact the committee for details.",
            "</p><p>Corrected email address for the Technician pool",
            "</p><p>Corrected<br>email address for the Technician pool",
            "</p><h3>Committee Contacts</h3><p>New committee chair",
            "<footer>Site revised June 3 2027</footer>",
        ]:
            with self.subTest(extra=extra):
                edited = original + extra
                self.assertEqual(after_contacts(edited, prior)["status"], "duplicate")
                self.assertEqual(after_contacts(edited, baseline=accepted)["status"], "unchanged")

    def test_notice_with_contact_clauses(self):
        headline = "May 2 2027: Pool has been updated"
        first = after_contacts(headline)
        self.assertEqual(first["status"], "human_review")
        for text in [
            headline + ". Contact the committee for details",
            headline + " Contact the committee for details",
            headline + ": please email us for more information",
            headline + "<br>Contact our office for the updated files",
            headline + "; email the coordinator for more information.",
            headline + ", contact our office for details.",
            headline + " — contact the team.",
            headline + "<br>Phone: 555-0100",
            "Email the committee for the schedule. " + headline,
            "Corrected phone number for the pool; " + headline,
            headline + "</p><p>Corrected email address for the Technician pool",
            headline + "</p><p>Committee chair, new@example.invalid, June 5 2027",
        ]:
            with self.subTest(text=text):
                report = after_contacts(text)
                self.assertEqual(report["status"], "human_review")
                self.assertEqual(report["dates"], first["dates"])
                self.assertEqual(report["notice_id"], first["notice_id"])
                self.assertEqual(after_contacts(text, first["notice_id"])["status"], "duplicate")

    def test_contact_edit_preserves_notice_punctuation(self):
        for headline in ["May 2 2027 — The 2026–2030 pool was revised",
                         "May 2, 2027: Updated pool", "May 2 2027: Correction to T2B01"]:
            with self.subTest(headline=headline):
                first = after_contacts(headline)
                self.assertEqual(first["status"], "human_review")
                changed = after_contacts(headline + "<br>Phone: 555-0100", first["notice_id"])
                self.assertEqual(changed["status"], "duplicate")
                self.assertEqual(changed["dates"], first["dates"])

    def test_wrapped_notice(self):
        headline = "May 2 2027: Pool has been updated"
        first = after_contacts(headline)
        for text in [
            "May 2 2027: Pool<br>has been updated",
            "May 2 2027: <strong>Pool</strong><BR />has been <em>updated</em>",
            "May 2 2027:<br/>Pool has<br>been updated. Contact the office.",
            "May 2 2027: Pool has been<br><strong>updated</strong><br>Contact the committee",
        ]:
            with self.subTest(text=text):
                report = after_contacts(text)
                self.assertEqual(report["status"], "human_review")
                self.assertEqual(report["dates"], first["dates"])
                self.assertEqual(report["notice_id"], first["notice_id"])

    def test_contact_corrections_are_not_release_notices(self):
        for text in [
            "Corrected email address for the Technician pool",
            "June 5 2027: Corrected e-mail address for the Technician question pool",
            "The committee phone number was replaced.",
            "Contact details corrected for the pool. Website updated today.",
            "Corrected <strong>email</strong> address for the Technician pool",
            "Corrected<br>email address for the Technician pool",
            "May 2 2027: Corrected<br>telephone number for the committee",
        ]:
            with self.subTest(text=text):
                self.assertEqual(after_contacts(text)["status"], "unchanged")

    def test_effective_date_next_to_notice(self):
        for text in ["May 2 2027. The question pool was revised.",
                     "The question pool was revised. Effective May 2 2027. Contact the office."]:
            with self.subTest(text=text):
                first = after_contacts(text)
                self.assertEqual(first["status"], "human_review")
                self.assertIn("May 2 2027", first["dates"])
                later = after_contacts(text.replace("May 2", "May 3"), first["notice_id"])
                self.assertEqual(later["status"], "human_review")

    def test_real_notice_and_source_changes_still_require_review(self):
        text = "May 2 2027: Pool<br>has been updated. Contact the committee for details."
        first = after_contacts(text)
        previous = first["notice_id"]
        for report in [
            after_contacts(text.replace("May 2", "May 3"), previous),
            after_contacts(text + " Correction to T2B01.", previous),
            after_contacts(text + "<a href='/downloads/revised.docx'>Pool</a>", previous),
            after_contacts(text, previous, **{PHOTO:b"\xff\xd8\xffnew"}),
        ]:
            with self.subTest(changes=report["changes"]):
                self.assertEqual(report["status"], "human_review")
                self.assertNotEqual(report["notice_id"], previous)
        self.assertIn("May 3 2027", after_contacts(text.replace("May 2", "May 3"))["dates"])
        self.assertEqual(after_contacts(text + " Correction to T2B01.")["changes"][0]["mentioned_ids"],
                         ["T2B01"])

    def test_noise(self):
        noisy = PAGE.replace(b"Unrelated",b"General news").replace(b"<p>",b"<p style='color:red'>    ")
        self.assertEqual(check(**{m.SOURCE:noisy})["status"],"unchanged")
        self.assertEqual(BASE["dates"],["February 19, 2026"])
    def test_later_notice(self):
        contacts = PAGE.replace(b"</div>",b"<p>Committee Contacts: new contact</p></div>")
        self.assertEqual(check(**{m.SOURCE:contacts})["status"],"unchanged")
        notice=contacts.replace(b"</div>",b"<p>Withdrawal T2A01 January 8, 2027</p></div>")
        self.assertEqual(check(**{m.SOURCE:notice})["status"],"human_review")
    def test_update_after_contacts(self):
        contacts = PAGE.replace(b"</div>", b"<p>Committee Contacts:</p><p>Updated address</p></div>")
        def append(text):
            return check(**{m.SOURCE:contacts.replace(b"</div>", b"<p>"+text+b"</p></div>")})
        for noise in [b"Website updated May 2 2027", b"New contact for the committee", b"Updated email address"]:
            self.assertEqual(append(noise)["status"], "unchanged")
        for headline in [b"Updated pool", b"Technician question pool revised", b"Updated Technician pool"]:
            report = append(headline+b" May 2 2027")
            self.assertEqual(report["status"], "human_review")
            self.assertIn("May 2 2027", report["dates"])
            self.assertEqual(report["changes"][0]["source"], m.SOURCE)
    def test_pool_notice_phrasing(self):
        contacts = PAGE.replace(b"</div>", b"<p>Committee Contacts:</p><p>Current address</p></div>")
        def source(text):
            return contacts.replace(b"</div>", ("<p>"+text+"</p></div>").encode())
        for text in ["Updated 2026–2030 Technician pool May 2 2027", "May 2 2027: Pool has been updated",
                     "May 2 2027 — The 2026-2030 Technician question pool was recently revised",
                     "May 2 2027: Updates to the Technician Class question pool",
                     "The pool is now amended as of May 2 2027",
                     "Updated 2026–2030\nTechnician <strong>pool</strong> May 2 2027",
                     "May 2 2027: Revisions to the 2026–2030 Technician pool"]:
            with self.subTest(text=text):
                page = source(text)
                report = check(**{m.SOURCE:page})
                self.assertEqual(report["status"], "human_review")
                self.assertIn("May 2 2027", report["dates"])
                self.assertEqual(len(report["changes"]), 1)
                self.assertEqual(report["changes"][0]["source"], m.SOURCE)
                same = m.check(BASE, {**FILES,m.SOURCE:page}.__getitem__, report["notice_id"])
                self.assertEqual(same["status"], "duplicate")
                later = source(text.replace("May 2", "May 3"))
                self.assertNotEqual(check(**{m.SOURCE:later})["notice_id"], report["notice_id"])
        for noise in ["Contact list updated May 2 2027", "Question Pool Committee address updated",
                      "Updated email for the pool committee", "Website has been updated",
                      "New email address for the Technician pool", "Updated contacts for the question pool"]:
            self.assertEqual(check(**{m.SOURCE:source(noise)})["status"], "unchanged")
    def test_notice_id_ignores_footer_changes(self):
        page = PAGE.replace(b"</div>", b"<p>Committee Contacts</p><p>Updated pool May 2 2027</p>"
                            b"<footer><div>Website updated June 3 2027</div></footer></div>")
        notice = check(**{m.SOURCE:page})
        self.assertEqual(notice["status"], "human_review")
        self.assertIn("May 2 2027", notice["dates"])
        self.assertNotIn("June 3 2027", notice["dates"])
        edit = page.replace(b"Website updated June 3 2027", b"<a href='/downloads/site.pdf'>Site help</a>")
        self.assertEqual(check(**{m.SOURCE:edit})["notice_id"], notice["notice_id"])
    def test_replacement(self):
        change = PAGE.replace(b"current",b"replacement").replace(b"release",b"Errata T1A01 March 3, 2027")
        result=check(**{m.SOURCE:change})
        self.assertEqual(result["status"],"human_review")
        self.assertEqual(len(result["changes"]),3)
        self.assertEqual(result["changes"][0]["mentioned_ids"],["T1A01"])
        self.assertIn("March 3, 2027",result["dates"])
        files={**FILES,m.SOURCE:change}
        self.assertEqual(m.check(BASE,files.__getitem__,result["notice_id"])["status"],"duplicate")
    def test_figure(self):
        result=check(**{PHOTO:b"\xff\xd8\xffchanged"})
        self.assertEqual(result["changes"][0]["kind"],"figure")
    def test_docx(self):
        source=(m.ROOT/"official.txt").read_text().splitlines()
        questions=m.questions(source)
        self.assertEqual(len(questions),409)
        questions["T1A01"][1]="fixture"
        data=BytesIO()
        with ZipFile(data,"w") as doc:
            doc.writestr("word/document.xml",'<doc xmlns="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
                "".join("<p><t>"+escape(line)+"</t></p>" for rows in questions.values() for line in rows)+"</doc>")
        report=check(**{DOC:data.getvalue()})
        self.assertEqual(report["changes"][0]["question_ids"],["T1A01"])
    def test_failures(self):
        for url in FILES:
            self.assertEqual(check(**{url:b"<html>failure</html>"})["status"],"incomplete")
        result=m.check(BASE,lambda _: (_ for _ in ()).throw(TimeoutError("timed out")))
        self.assertEqual(len(result["failures"]),3)
        self.assertEqual(result["status"],"incomplete")
        self.assertEqual(check(**{DOC:b"PKbroken"})["status"],"incomplete")
    def test_no_remote_link_fetch(self):
        files={**FILES,m.SOURCE:PAGE.replace(b"</div>",b'<a href="https://other.invalid/file.pdf"></a></div>')}
        self.assertEqual(m.check(BASE,files.__getitem__)["status"],"unchanged")

if __name__=="__main__":
    unittest.main()
