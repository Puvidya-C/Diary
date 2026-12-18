import json

from django.test import TestCase
from django.urls import reverse

from .models import DiaryEntry, DiaryPage


class DiaryPageTests(TestCase):
    def test_sections_share_the_open_book_shell(self):
        for name in ("home", "pages", "write_new", "calendar", "keepsakes", "settings"):
            response = self.client.get(reverse(name))
            self.assertEqual(response.status_code, 200)
            self.assertContains(response, 'class="book-open"')
            self.assertContains(response, 'id="opening-overlay"')

    def test_create_save_and_reopen_separate_pages(self):
        create = self.client.post(
            reverse("entry_collection"),
            data=json.dumps(
                {
                    "title": "Moonlit walk",
                    "date": "2026-12-18",
                    "mood": "dreamy",
                    "pages": [
                        {"number": 1, "content": "The trees were silver."},
                        {"number": 2, "content": ""},
                    ],
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(create.status_code, 201)
        entry_id = create.json()["id"]
        self.assertEqual(create.json()["pages"][0]["content"], "The trees were silver.")

        save = self.client.put(
            reverse("entry_detail", args=[entry_id]),
            data=json.dumps(
                {
                    "title": "Moonlit walk",
                    "date": "2026-12-18",
                    "mood": "dreamy",
                    "is_keepsake": True,
                    "pages": [
                        {"number": 1, "content": "The trees were silver."},
                        {"number": 2, "content": "A fox crossed the path."},
                    ],
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(save.status_code, 200)
        self.assertEqual(DiaryPage.objects.filter(entry_id=entry_id).count(), 2)

        reopened = self.client.get(reverse("entry_detail", args=[entry_id]))
        self.assertEqual(
            [page["content"] for page in reopened.json()["pages"]],
            ["The trees were silver.", "A fox crossed the path."],
        )
        writer_page = self.client.get(reverse("write_entry", args=[entry_id]))
        self.assertContains(writer_page, "The trees were silver.")
        self.assertContains(writer_page, "A fox crossed the path.")
        self.assertTrue(DiaryEntry.objects.get(pk=entry_id).is_keepsake)

    def test_rejects_invalid_page_numbers_without_partial_update(self):
        entry = DiaryEntry.objects.create(title="Old story", entry_date="2026-12-18")
        DiaryPage.objects.create(entry=entry, page_number=1, content="Keep me")
        response = self.client.put(
            reverse("entry_detail", args=[entry.pk]),
            data=json.dumps(
                {
                    "title": "Changed",
                    "date": "2026-12-18",
                    "mood": "happy",
                    "pages": [{"number": 0, "content": "Bad page"}],
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        entry.refresh_from_db()
        self.assertEqual(entry.title, "Old story")
        self.assertEqual(entry.pages.get(page_number=1).content, "Keep me")
