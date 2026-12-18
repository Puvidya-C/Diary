from django.contrib import admin

from .models import DiaryEntry, DiaryPage


class DiaryPageInline(admin.TabularInline):
    model = DiaryPage
    extra = 0


@admin.register(DiaryEntry)
class DiaryEntryAdmin(admin.ModelAdmin):
    list_display = ("title", "entry_date", "mood", "is_keepsake", "updated_at")
    list_filter = ("mood", "is_keepsake", "entry_date")
    inlines = [DiaryPageInline]
