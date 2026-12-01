# Using Job Tracker every day (Windows)

[Back to the README](../README.md)

This sets Job Tracker up as an app on your Windows computer: a shortcut starts it, it opens in the browser, a phone on
the same Wi-Fi can use it too, and your data is backed up every day. Everything runs in Docker on your own computer;
nothing goes to the internet.

The app you use and the code you develop live in **two folders**. The everyday folder only follows the `main` branch
and is updated with a click; you never edit it. That keeps unfinished changes and test data away from your real data.

## What you need

- Windows 10 or 11 with [Docker Desktop](https://www.docker.com/products/docker-desktop/) (set to start with Windows,
  in its settings) and [Git](https://git-scm.com/download/win).
- About 2 GB of free disk space for the app, plus room for your documents and backups.

## Install

1. **Get the app** into a folder of its own (not the one you develop in), for example `C:\Apps\JobTracker`:

   ```powershell
   git clone https://github.com/Czyknk/job-tracker.git C:\Apps\JobTracker
   cd C:\Apps\JobTracker
   ```

2. **Create your settings**: copy `.env.example` to `.env` and open it in a text editor.

   ```powershell
   Copy-Item .env.example .env
   notepad .env
   ```

   Set at least these. A long random value, for the secret and the passwords, comes from:

   ```powershell
   $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
   ```

   | Setting | What to put |
   | --- | --- |
   | `JWT_SECRET` | a long random value |
   | `APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD` | the account you sign in with (password at least 12 characters) |
   | `DB_PASSWORD`, `S3_SECRET_KEY` | long random values (set them now: the database and the storage keep the first ones) |
   | `BACKUP_DIR` | optional: where backups go, e.g. a OneDrive folder (default: `Documents\Job Tracker backups`) |
   | `GEMINI_API_KEY` | optional: a free key from [Google AI Studio](https://aistudio.google.com/) for the AI offer summaries |

3. **Create the shortcuts** (desktop and Start menu, with the app icon):

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\windows\create-shortcuts.ps1
   ```

4. **Start it** with the **Job Tracker** shortcut. The first start builds the app, which takes a few minutes; later
   starts take seconds. The browser opens http://localhost:8081: sign in with the account from `.env`.

5. **Back up every day** (at 20:00; a backup missed while the computer was off runs at the next start):

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\windows\schedule-backup.ps1
   ```

## The shortcuts

| Shortcut | Where | What it does |
| --- | --- | --- |
| **Job Tracker** | desktop, Start menu | starts Docker Desktop if needed, then the app, and opens it in the browser |
| **Stop Job Tracker** | Start menu | stops the app; the data is kept |
| **Back up Job Tracker** | Start menu | backs up the data now |
| **Update Job Tracker** | Start menu | backs up, then updates to the newest version (see below) |

Once Docker Desktop starts with Windows, the app starts with it too, until you stop it with **Stop Job Tracker**.
Settings in the app shows which version is running.

## On your phone (same Wi-Fi)

1. **Let the phone in** through Windows Firewall, once. It asks for administrator rights, and only opens port 8081 on
   private (home) networks, never on public ones:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\windows\allow-phone-access.ps1
   ```

   Your home Wi-Fi must be a **private network** in Windows: Settings > Network & internet > Wi-Fi > your network >
   Network profile type: Private.

2. **Open the app on the phone** at the address the **Job Tracker** shortcut shows, for example
   `http://192.168.1.19:8081`. The computer has to be on and the app running.

3. **Add it to the home screen**: in Chrome, the menu > Add to home screen (on an iPhone, in Safari: Share > Add to
   Home Screen). You stay signed in for 30 days (`SESSION_TTL` in `.env`).

The browser marks the address as "Not secure" because it is plain HTTP. Within your home Wi-Fi, with your own
devices, that is acceptable; outside it, the app is not reachable at all.

The router may give the computer a different address after a while. To keep it, reserve the address for the computer
in the router's settings (often called "DHCP reservation" or "static lease").

## Backups

A backup is a folder named after its date and time (`job-tracker_2026-12-01_200000`) with the database
(`database.dump`), every uploaded document (`files`) and a note of when and why it was made (`info.txt`). The 14
newest are kept. Backups of the app you use matter most once it holds your real job search, so keep them somewhere
that survives the computer, such as a OneDrive folder (`BACKUP_DIR`).

**To restore one** (it replaces all data in the app, so it asks first):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\restore.ps1
powershell -ExecutionPolicy Bypass -File scripts\windows\restore.ps1 -Backup "C:\path\to\job-tracker_2026-12-01_200000"
```

Without `-Backup` it takes the newest backup.

## Updates

New features reach the app when they are on GitHub's `main` branch. **Update Job Tracker** then:

1. stops if this folder has local changes or is not on `main` (it only runs the app);
2. shows what is new and backs up the data;
3. gets the new version and lists new settings in `.env.example` that your `.env` does not have yet;
4. builds and starts it. Database changes (Flyway migrations) run on their own.

If the new version does not work, go back to the previous version **and** the data from just before the update
(anything entered since is lost, so it asks first):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\rollback.ps1
```

## Moving data from another folder

If you started using the app from another folder (for example the one you develop in), move the data over with a
backup there and a restore here:

```powershell
cd C:\path\to\the\old\folder
powershell -ExecutionPolicy Bypass -File scripts\windows\backup.ps1 -Destination C:\Temp\job-tracker-move
docker compose down

cd C:\Apps\JobTracker
powershell -ExecutionPolicy Bypass -File scripts\windows\restore.ps1 -Destination C:\Temp\job-tracker-move
```

`docker compose down` stops the old copy, so only one app uses port 8081.

## When something goes wrong

- **The shortcut shows an error**: the window stays open with the message and the last lines of the app's log.
- **Port 8081 is in use**: another copy of Job Tracker (another folder) or another program runs on it. Stop the other
  copy with `docker compose down` in its folder.
- **The app keeps restarting with `password authentication failed for user "jobtracker"`** (in the log, or in the
  error window): the database was created earlier with another password. PostgreSQL keeps the password it got on its
  first start and ignores a later `DB_PASSWORD`, and every folder shares the same data (the project name
  `job-tracker-app`), so a trial run from another folder counts too. Either start over with an empty database, which
  **deletes everything in it**:

  ```powershell
  docker compose down -v
  ```

  or keep the data and give the database the password from `.env` (assuming the default `DB_USER` and `DB_NAME`):

  ```powershell
  $password = ((Get-Content .env) -match '^\s*DB_PASSWORD\s*=' | Select-Object -First 1) -replace '^\s*DB_PASSWORD\s*=\s*', '' -replace '\s+#.*$', ''
  docker compose exec -T db psql -U jobtracker -d jobtracker -c "ALTER USER jobtracker WITH PASSWORD '$password';"
  docker compose restart app
  ```
- **The phone cannot connect**: check that the app runs on the computer, the phone is on the same Wi-Fi, the Wi-Fi is
  a private network in Windows, and `allow-phone-access.ps1` was run.
- **Forgot the password**: set `APP_ADMIN_RESET_PASSWORD=true` and a new `APP_ADMIN_PASSWORD` in `.env`, start the
  app, sign in, then remove `APP_ADMIN_RESET_PASSWORD` again. All other sessions are signed out.
- **The full log**: `docker compose logs app` in the app folder.

## Removing it

`docker compose down` stops the app and keeps the data. `docker compose down -v` **deletes all data** (the database and
the documents); make a backup first. Then delete the folder, the shortcuts and the backup task
(`schedule-backup.ps1 -Remove`) and, if you added it, the firewall rule (`allow-phone-access.ps1 -Remove`).
