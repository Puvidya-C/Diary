# Moonpetal Diary

A small Django diary with a shared storybook interface, SQLite storage, and a two-page writing view. Diary content is stored as ordered `DiaryPage` records connected to each entry.

## Run locally

```powershell
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Open `http://127.0.0.1:8000/`. Write a page and it will autosave; use the settings page to adjust motion, day/night appearance, and page-turn audio.

This project is configured for local development (`DEBUG=True`). Set a private `SECRET_KEY`, turn off debug mode, and configure allowed hosts before deploying it.
