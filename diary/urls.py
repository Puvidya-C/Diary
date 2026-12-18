from django.urls import path

from . import views


urlpatterns = [
    path("", views.home, name="home"),
    path("pages/", views.my_pages, name="pages"),
    path("write/", views.write_entry, name="write_new"),
    path("write/<int:entry_id>/", views.write_entry, name="write_entry"),
    path("calendar/", views.calendar_page, name="calendar"),
    path("keepsakes/", views.keepsakes, name="keepsakes"),
    path("settings/", views.settings_page, name="settings"),
    path("api/entries/", views.entry_collection, name="entry_collection"),
    path("api/entries/<int:entry_id>/", views.entry_detail, name="entry_detail"),
]
