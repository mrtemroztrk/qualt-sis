from django.test import TestCase

from learning_outcomes.tests.base import ScoreWorld
from automations.quality.academic_checks.services import gaps

URL = "/api/automations/matrix/"


class MatrixTests(ScoreWorld, TestCase):
    def setUp(self):
        self.build_score_world()
        self.build_pdf_example()

    def test_scope_and_weights(self):
        for user in (self.advisor, self.student):
            self.assertEqual(self.client_for(user).get(URL).status_code, 403)
        self.assertEqual(self.client_for(self.head).get(URL, {"department": self.ee.pk}).status_code, 404)
        self.assertEqual(self.client_for(self.admin).get(URL, {"department": self.ee.pk}).data["uncovered"], ["PO1"])
        res = self.client_for(self.head).get(URL).json()
        self.assertEqual(len(res["departments"]), 1)
        self.assertEqual([lo["weight"] for lo in res["courses"][0]["cells"][str(self.po1.pk)]], [100, 50])
        self.assertNotIn("student", str(res))

    def test_missing_and_retired_links(self):
        self.course("CSE 555")
        self.lo2.is_active = False
        self.lo2.save()
        res = self.client_for(self.head).get(URL).json()
        self.assertEqual(res["uncovered"], ["PO2"])
        self.assertEqual(res["courses"][1]["cells"], {})
        self.cse301.is_active = False
        self.cse301.save()
        self.assertEqual(self.client_for(self.head).get(URL).data["uncovered"], ["PO1", "PO2"])
        self.assertEqual(gaps(self.cse.pk).count(), 2)
