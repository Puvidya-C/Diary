import calendar
import json
from datetime import date

from django.db import transaction
from django.db.models import Count
from django.http import HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, render
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from .models import DiaryEntry, DiaryPage


def _entry_data(entry):
    return {
        "id": entry.pk,
        "title": entry.title,
        "date": entry.entry_date.isoformat(),
        "mood": entry.mood,
        "is_keepsake": entry.is_keepsake,
        "pages": [
            {"number": page.page_number, "content": page.content}
            for page in entry.pages.all()
        ],
    }


def home(request):
    entries = DiaryEntry.objects.prefetch_related("pages")
    mood_colors = {
        "dreamy": "#b69acf",
        "happy": "#edc66d",
        "calm": "#91b387",
        "curious": "#78b8b2",
        "tired": "#a89f90",
        "blue": "#86a8d0",
    }
    counts = dict(
        DiaryEntry.objects.values("mood")
        .annotate(total=Count("id"))
        .values_list("mood", "total")
    )
    mood_total = sum(counts.values())
    segments = []
    offset = 0.0
    for mood, _label in DiaryEntry.MOODS:
        count = counts.get(mood, 0)
        if not count:
            continue
        end = offset + count / mood_total * 100
        segments.append(f"{mood_colors[mood]} {offset:.2f}% {end:.2f}%")
        offset = end
    mood_pie = (
        f"conic-gradient({', '.join(segments)})"
        if segments
        else "conic-gradient(#d8c6a6 0 100%)"
    )
    max_count = max(counts.values(), default=0)
    mood_bars = [
        {
            "label": label,
            "emoji": {"dreamy": "🌙", "happy": "☀", "calm": "🍃", "curious": "🦋", "tired": "☁", "blue": "💧"}[mood],
            "count": counts.get(mood, 0),
            "width": counts.get(mood, 0) / max_count * 100 if max_count else 0,
            "color": mood_colors[mood],
        }
        for mood, label in DiaryEntry.MOODS
    ]
    return render(
        request,
        "diary/home.html",
        {
            "entries": entries[:5],
            "entry_count": entries.count(),
            "keepsake_count": DiaryEntry.objects.filter(is_keepsake=True).count(),
            "page_count": DiaryPage.objects.count(),
            "mood_pie": mood_pie,
            "mood_bars": mood_bars,
        },
    )


def my_pages(request):
    entries = DiaryEntry.objects.prefetch_related("pages")
    return render(request, "diary/pages.html", {"entries": entries})


def write_entry(request, entry_id=None):
    entry = None
    if entry_id is not None:
        entry = get_object_or_404(
            DiaryEntry.objects.prefetch_related("pages"), pk=entry_id
        )
    return render(
        request,
        "diary/writer.html",
        {
            "entry": entry,
            "entry_json": _entry_data(entry) if entry else None,
            "today": timezone.localdate(),
        },
    )


def calendar_page(request):
    today = timezone.localdate()
    try:
        year = int(request.GET.get("year", today.year))
        month = int(request.GET.get("month", today.month))
        first_day = date(year, month, 1)
    except (TypeError, ValueError):
        first_day = today.replace(day=1)
        year, month = first_day.year, first_day.month
    weeks = calendar.Calendar(firstweekday=6).monthdatescalendar(year, month)
    mood_entries = {
        entry.entry_date: entry
        for entry in DiaryEntry.objects.filter(
            entry_date__year=year, entry_date__month=month
        )
    }
    return render(
        request,
        "diary/calendar.html",
        {
            "month_name": first_day.strftime("%B %Y"),
            "weeks": weeks,
            "mood_entries": mood_entries,
            "previous_month": (
                first_day.replace(day=1) - timezone.timedelta(days=1)
            ),
            "next_month": (
                (first_day.replace(day=28) + timezone.timedelta(days=4)).replace(day=1)
            ),
            "today": today,
        },
    )


def keepsakes(request):
    entries = DiaryEntry.objects.filter(is_keepsake=True).prefetch_related("pages")
    return render(request, "diary/keepsakes.html", {"entries": entries})


def settings_page(request):
    return render(request, "diary/settings.html")


def _read_json(request):
    try:
        data = json.loads(request.body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    return data if isinstance(data, dict) else None


@require_http_methods(["POST"])
def entry_collection(request):
    data = _read_json(request)
    if data is None:
        return JsonResponse({"error": "A JSON object is required."}, status=400)

    entry_date = data.get("date") or timezone.localdate().isoformat()
    try:
        parsed_date = date.fromisoformat(entry_date)
    except (TypeError, ValueError):
        return JsonResponse({"error": "Enter a valid diary date."}, status=400)

    submitted_pages = data.get("pages", [])
    if not isinstance(submitted_pages, list):
        return JsonResponse({"error": "Pages must be a list."}, status=400)
    normalized_pages = []
    seen_numbers = set()
    for page in submitted_pages:
        if not isinstance(page, dict) or not isinstance(page.get("content", ""), str):
            return JsonResponse({"error": "Each page needs text content."}, status=400)
        try:
            number = int(page.get("number"))
        except (TypeError, ValueError):
            return JsonResponse({"error": "Page numbers must be positive integers."}, status=400)
        if number < 1:
            return JsonResponse({"error": "Page numbers must be positive integers."}, status=400)
        if number in seen_numbers:
            return JsonResponse({"error": "Page numbers must be unique."}, status=400)
        seen_numbers.add(number)
        normalized_pages.append((number, page.get("content", "")))

    with transaction.atomic():
        entry = DiaryEntry.objects.create(
            title=(str(data.get("title") or "").strip()[:180] or "A new little story"),
            entry_date=parsed_date,
            mood=data.get("mood")
            if data.get("mood") in dict(DiaryEntry.MOODS)
            else "dreamy",
        )
        page_contents = dict(normalized_pages)
        page_numbers = sorted({1, 2, *seen_numbers})
        DiaryPage.objects.bulk_create([
            DiaryPage(
                entry=entry,
                page_number=number,
                content=page_contents.get(number, ""),
            )
            for number in page_numbers
        ])
    return JsonResponse(_entry_data(entry), status=201)


@require_http_methods(["GET", "PUT", "DELETE"])
def entry_detail(request, entry_id):
    entry = get_object_or_404(DiaryEntry.objects.prefetch_related("pages"), pk=entry_id)
    if request.method == "GET":
        return JsonResponse(_entry_data(entry))
    if request.method == "DELETE":
        entry.delete()
        return HttpResponse(status=204)

    data = _read_json(request)
    if data is None:
        return JsonResponse({"error": "A JSON object is required."}, status=400)

    title = data.get("title", entry.title)
    mood = data.get("mood", entry.mood)
    entry_date = data.get("date", entry.entry_date.isoformat())
    pages = data.get("pages", [])
    if not isinstance(title, str) or not title.strip():
        return JsonResponse({"error": "A title is required."}, status=400)
    if not isinstance(pages, list):
        return JsonResponse({"error": "Pages must be a list."}, status=400)
    if mood not in dict(DiaryEntry.MOODS):
        return JsonResponse({"error": "Choose a valid mood."}, status=400)
    try:
        parsed_date = date.fromisoformat(entry_date)
    except (TypeError, ValueError):
        return JsonResponse({"error": "Enter a valid diary date."}, status=400)

    normalized_pages = []
    for page in pages:
        if not isinstance(page, dict) or not isinstance(page.get("content", ""), str):
            return JsonResponse({"error": "Each page needs text content."}, status=400)
        try:
            number = int(page.get("number"))
        except (TypeError, ValueError):
            return JsonResponse({"error": "Page numbers must be positive integers."}, status=400)
        if number < 1:
            return JsonResponse({"error": "Page numbers must be positive integers."}, status=400)
        normalized_pages.append((number, page.get("content", "")))

    with transaction.atomic():
        entry.title = title.strip()[:180]
        entry.mood = mood
        entry.entry_date = parsed_date
        entry.is_keepsake = bool(data.get("is_keepsake", entry.is_keepsake))
        entry.save()
        for number, content in normalized_pages:
            DiaryPage.objects.update_or_create(
                entry=entry,
                page_number=number,
                defaults={"content": content},
            )
    entry.refresh_from_db()
    return JsonResponse(_entry_data(entry))
