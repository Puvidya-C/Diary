from django.db import models


class DiaryEntry(models.Model):
    MOODS = [
        ("dreamy", "Dreamy"),
        ("happy", "Happy"),
        ("calm", "Calm"),
        ("curious", "Curious"),
        ("tired", "Tired"),
        ("blue", "A little blue"),
    ]

    title = models.CharField(max_length=180, default="A new little story")
    entry_date = models.DateField()
    mood = models.CharField(max_length=12, choices=MOODS, default="dreamy")
    is_keepsake = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-entry_date", "-updated_at"]

    def __str__(self):
        return self.title


class DiaryPage(models.Model):
    entry = models.ForeignKey(
        DiaryEntry, on_delete=models.CASCADE, related_name="pages"
    )
    page_number = models.PositiveIntegerField()
    content = models.TextField(blank=True)

    class Meta:
        ordering = ["page_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["entry", "page_number"], name="unique_diary_entry_page"
            )
        ]

    def __str__(self):
        return f"{self.entry.title} — page {self.page_number}"
