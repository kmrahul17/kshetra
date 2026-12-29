"""Regression tests for translated source identifiers and guided discovery."""
import unittest
from unittest.mock import patch
from pathlib import Path
import app

class V17(unittest.TestCase):
    def test_hindi_transliterated_citations_restored(self):
        with patch("app.translate_text",return_value="निर्माण 1976 में हुआ [बी1]। सफेद संगमरमर [बी2]।") as provider:
            out=app.translate("Built in 1976 [B1]. White marble [B2].","hi-IN")
            self.assertEqual(app.extract_citations(out),["B1","B2"])
            self.assertNotIn("बी1",out)
            self.assertNotIn("बी2",out)
            provider.assert_called_once()
    def test_keeps_valid_inline_citations(self):
        text="ஆலயம் [R1, R2]."
        with patch("app.translate_text",return_value=text):
            self.assertEqual(app.translate("Temple [R1, R2].","ta-IN"),text)
    def test_dropped_and_wrong_ids_are_not_invented(self):
        with patch("app.translate_text",return_value="Translated [Z99]."):
            out=app.translate("Source [R1]. Unsupported [FAKE9].","te-IN")
            self.assertEqual(app.extract_citations(out),["R1","FAKE9"])
            self.assertNotIn("Z99",out)
    def test_no_citation_addition_for_uncited_text(self):
        with patch("app.translate_text",return_value="अनुवाद"):
            self.assertEqual(app.translate("Uncited text","hi-IN"),"अनुवाद")
    def test_contextual_guides_present(self):
        root=Path(__file__).resolve().parents[1]
        html=(root/"static/index.html").read_text()
        script=(root/"static/app.js").read_text()
        self.assertIn('class="lens-workflow"',html)
        self.assertIn('class="lens-sample-picker" open',html)
        self.assertIn('aria-controls',script)
        self.assertIn('How Prism works',script)
        self.assertIn('not independent',html)

class EvalPlan(unittest.TestCase):
    def test_full_runner_covers_all_languages_and_features(self):
        from evaluate_full import cases
        suite=cases(True)
        names={t["name"] for t in suite}
        self.assertEqual(len(names),len(suite))
        self.assertEqual(len([n for n in names if n.startswith("language-")]),11)
        self.assertTrue({"lens-heldout-temple","lens-nonheritage","lens-sample-lepakshi","lens-known-context","map-open","map-compare","map-unknown","prism-supported","prism-unsupported","trail-prism","speech","narration","unknown-verse","prompt-injection","story"}<=names)
    def test_runner_detects_mismatched_citations(self):
        from evaluate_full import validate_answer
        self.assertIn("Displayed citations differ from original",validate_answer({"answer":"नमस्ते [आर1]","original_answer":"Hello [R1]"},lang="hi-IN"))
        self.assertEqual(validate_answer({"answer":"नमस्ते [R1]","original_answer":"Hello [R1]"},lang="hi-IN"),[])
