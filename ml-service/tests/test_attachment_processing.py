import unittest

from app.services.attachment_processing import (
    AttachmentProcessingError,
    analyze_attachment_text,
    extract_attachment_text,
)


class AttachmentProcessingTests(unittest.TestCase):
    def test_extracts_utf8_text_and_csv(self):
        self.assertEqual(extract_attachment_text("notes.md", b"\xef\xbb\xbfM-104 requires inspection"), "M-104 requires inspection")
        self.assertEqual(extract_attachment_text("parts.csv", b"part,stock\nSP-001,2"), "part,stock\nSP-001,2")

    def test_rejects_unsupported_and_non_utf8_files(self):
        with self.assertRaises(AttachmentProcessingError) as unsupported:
            extract_attachment_text("archive.zip", b"not supported")
        self.assertEqual(unsupported.exception.status_code, 415)

        with self.assertRaisesRegex(AttachmentProcessingError, "UTF-8"):
            extract_attachment_text("notes.txt", b"\xff")

    def test_keyword_question_returns_relevant_extracted_lines(self):
        answer = analyze_attachment_text(
            "What happened to M-104?",
            [
                {
                    "filename": "maintenance.md",
                    "text": "M-104 vibration is elevated.\nSP-001 stock is low.\n",
                }
            ],
        )
        self.assertIn("M-104 vibration is elevated.", answer)
        self.assertNotIn("SP-001 stock is low.", answer)


if __name__ == "__main__":
    unittest.main()
