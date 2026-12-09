#!/usr/bin/env bash
# Job Tracker on Linux: one command for everything, run through ./job-tracker in the repository folder.
#   ./job-tracker                  a menu of the actions below
#   ./job-tracker <command> [...]  start | stop | backup | restore [backup folder] | update | rollback | setup | help
# Options: --no-browser (start), --force (restore, rollback: do not ask), --to <folder> (where backups are),
#          --keep <n> (backup: how many to keep), --pause (wait for Enter before the window closes; the launcher uses it)
# scripts\windows\job-tracker.ps1 does the same on Windows; both make and read the same backups.

. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

NO_BROWSER=0 FORCE=0 DESTINATION='' KEEP=14 REASON='manual'
ARGS=()

# ---------------------------------------------------------------- commands

cmd_start() {
    [[ -f $REPO_ROOT/.env ]] ||
        fail "There is no .env file in $REPO_ROOT. Copy .env.example to .env, fill in your account and passwords, and start again."
    ensure_docker
    use_checked_out_version
    if [[ -n $APP_RELEASE ]]; then
        say "Starting Job Tracker $APP_RELEASE (the first time it is downloaded, which takes a minute)..."
    else
        say 'Starting the app (the first time it is built, which takes a few minutes)...'
    fi
    # --wait returns once every service reports healthy, so the app answers when the browser opens
    if ! compose up -d --wait; then
        problem 'Job Tracker did not start. The last lines of its log:'
        compose logs --tail 20 app || true
        pause_if_asked
        exit 1
    fi
    local url="http://localhost:$APP_PORT" lan
    printf '\n'
    success "Job Tracker is running: $url"
    lan=$(address_for_other_devices)
    if [[ -n $lan ]]; then
        say "On other devices in the same network: http://$lan:$APP_PORT"
    elif [[ -n $(app_bind) ]]; then
        say "Only this computer can open it (APP_BIND=$(app_bind) in .env)."
    fi
    if [[ $NO_BROWSER -eq 0 ]] && command -v xdg-open > /dev/null 2>&1; then
        xdg-open "$url" > /dev/null 2>&1 &
    fi
    # A moment to read the addresses before the launcher's window closes
    [[ $PAUSE -eq 1 ]] && sleep 6
    return 0
}

cmd_stop() {
    if ! docker_running; then
        say 'Docker is not running, so Job Tracker is not running either.'
        return 0
    fi
    say 'Stopping Job Tracker...'
    # down removes the containers but keeps the volumes (no -v), so nothing is lost
    compose down
    success 'Job Tracker is stopped. Your data is kept.'
}

cmd_backup() {
    local root old
    root=$(backup_root "$DESTINATION")
    ensure_docker
    new_backup "$root" "$REASON"
    # Keep the newest ones; the rest go, oldest first
    while IFS= read -r old; do
        [[ -n $old ]] || continue
        rm -rf "$old"
        say "Removed the old backup $(basename "$old")"
    done < <(list_backups "$root" | tail -n +$((KEEP + 1)))
    printf '\n'
    success "Backed up to $BACKUP_FOLDER"
}

cmd_restore() {
    local backup=${ARGS[0]:-} root created
    if [[ -z $backup ]]; then
        root=$(backup_root "$DESTINATION")
        backup=$(list_backups "$root" | head -n 1)
        [[ -n $backup ]] || fail "There is no backup in $root."
    fi
    backup=$(absolute_path "$backup")
    [[ -f $backup/database.dump ]] || fail "$backup is not a Job Tracker backup (it has no database.dump)."
    created=$(backup_info "$backup" created)
    if [[ $FORCE -eq 0 ]] &&
        ! confirm_replace "This replaces all Job Tracker data with the backup from $created ($backup). Everything entered after it is lost."; then
        say 'Nothing was changed.'
        return 0
    fi
    ensure_docker
    restore_backup "$backup"
    printf '\n'
    success "Restored the backup from $created. Job Tracker is running: http://localhost:$APP_PORT"
}

# This folder only runs the app: local changes would be overwritten or block an update or a rollback
require_clean_folder() {
    [[ -z $(git -C "$REPO_ROOT" status --porcelain) ]] ||
        fail "This folder has local changes ($REPO_ROOT). It should only run the app; develop in another folder. Undo them (git restore / git clean) and try again."
}

cmd_update() {
    local branch current new_commits updated have missing
    require_clean_folder
    branch=$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD)
    [[ $branch == main ]] || fail "This folder is on the branch '$branch'; updates come from main (git switch main)."

    say 'Looking for a new version...'
    git -C "$REPO_ROOT" fetch --quiet origin main
    current=$(git -C "$REPO_ROOT" rev-parse --short HEAD)
    new_commits=$(git -C "$REPO_ROOT" log --oneline HEAD..origin/main)
    if [[ -z $new_commits ]]; then
        success "Job Tracker is up to date ($current)."
        return 0
    fi
    say "New changes since $current:"
    while IFS= read -r line; do say "  $line"; done <<< "$new_commits"

    ensure_docker
    new_backup "$(backup_root "$DESTINATION")" "update from $current"
    say "Backed up to $BACKUP_FOLDER"

    say 'Getting the new version...'
    git -C "$REPO_ROOT" merge --ff-only --quiet origin/main

    # New settings in .env.example that this .env does not have yet (they may have defaults, but worth a look)
    if [[ -f $REPO_ROOT/.env.example && -f $REPO_ROOT/.env ]]; then
        have=$(sed -n 's/^[[:space:]]*\([A-Za-z0-9_]\{1,\}\)[[:space:]]*=.*/\1/p' "$REPO_ROOT/.env")
        missing=$(sed -n 's/^[[:space:]]*\([A-Za-z0-9_]\{1,\}\)[[:space:]]*=.*/\1/p' "$REPO_ROOT/.env.example" |
            grep -vxF -f <(printf '%s\n' "$have") | paste -sd, - || true)
        if [[ -n $missing ]]; then
            warn "New settings in .env.example, not in your .env: $missing"
            say 'The app uses their defaults until you add them.'
        fi
    fi

    use_checked_out_version
    say 'Building and starting the new version (a few minutes)...'
    compose up -d --build --wait ||
        fail 'The new version did not start. To go back to the previous version and its data: ./job-tracker rollback'
    updated=$(git -C "$REPO_ROOT" rev-parse --short HEAD)
    printf '\n'
    success "Job Tracker is updated ($current -> $updated) and running: http://localhost:$APP_PORT"
    say 'If something is wrong with it, ./job-tracker rollback goes back to the previous version and its data.'
}

cmd_rollback() {
    local root backup='' folder commit created current previous
    root=$(backup_root "$DESTINATION")
    # The newest backup an update made before updating
    while IFS= read -r folder; do
        if [[ $(backup_info "$folder" reason) == 'update from '* ]]; then backup=$folder; break; fi
    done < <(list_backups "$root")
    [[ -n $backup ]] || fail "There is no backup from an update in $root, so there is nothing to roll back to."
    commit=$(backup_info "$backup" commit)
    [[ -n $commit ]] || fail "The backup $(basename "$backup") does not say which version it was made with."
    require_clean_folder

    created=$(backup_info "$backup" created)
    current=$(git -C "$REPO_ROOT" rev-parse --short HEAD)
    previous=${commit:0:7}
    if [[ $FORCE -eq 0 ]] &&
        ! confirm_replace "This goes back from version $current to $previous and to the data from $created. Everything entered since then is lost."; then
        say 'Nothing was changed.'
        return 0
    fi

    ensure_docker
    say "Going back to version $previous..."
    git -C "$REPO_ROOT" reset --hard --quiet "$commit"
    use_checked_out_version
    say 'Building the previous version (a few minutes)...'
    compose build
    restore_backup "$backup"
    printf '\n'
    success "Back on version $previous with the data from $created: http://localhost:$APP_PORT"
    say 'The next update brings the newest version again; wait for a fix if it was the broken one.'
}

# ---------------------------------------------------------------- setup

APPLICATIONS_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ICONS_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor"
SYSTEMD_USER_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"

# The app menu entry (GNOME, KDE and others): "Job Tracker" starts it; Manage, Stop, Back up and Update are its actions
install_desktop_entry() {
    local launcher="$REPO_ROOT/job-tracker" entry="$APPLICATIONS_DIR/job-tracker.desktop"
    mkdir -p "$APPLICATIONS_DIR" "$ICONS_DIR/192x192/apps" "$ICONS_DIR/512x512/apps"
    cp "$REPO_ROOT/frontend/public/icon-192.png" "$ICONS_DIR/192x192/apps/job-tracker.png"
    cp "$REPO_ROOT/frontend/public/icon-512.png" "$ICONS_DIR/512x512/apps/job-tracker.png"
    # bash runs the launcher, so it works without the executable bit; quoted for folders with spaces
    cat > "$entry" << EOF
[Desktop Entry]
Type=Application
Name=Job Tracker
Comment=Your job applications, next steps and documents
Icon=job-tracker
Exec=bash "$launcher" start --pause
Terminal=true
Categories=Office;
Actions=manage;stop;backup;update;

[Desktop Action manage]
Name=Manage (menu)
Exec=bash "$launcher" --pause

[Desktop Action stop]
Name=Stop
Exec=bash "$launcher" stop --pause

[Desktop Action backup]
Name=Back up now
Exec=bash "$launcher" backup --pause

[Desktop Action update]
Name=Update
Exec=bash "$launcher" update --pause
EOF
    command -v update-desktop-database > /dev/null 2>&1 && update-desktop-database "$APPLICATIONS_DIR" 2> /dev/null || true
    command -v gtk-update-icon-cache > /dev/null 2>&1 && gtk-update-icon-cache -q "$ICONS_DIR" 2> /dev/null || true
    say "Added Job Tracker to the app menu ($entry)"
}

# A daily backup at 20:00 with a systemd user timer; Persistent catches up on a backup missed while the computer was off
install_backup_timer() {
    if ! command -v systemctl > /dev/null 2>&1; then
        warn 'No systemd here, so no daily backup was set up; run ./job-tracker backup from cron instead.'
        return 0
    fi
    mkdir -p "$SYSTEMD_USER_DIR"
    cat > "$SYSTEMD_USER_DIR/job-tracker-backup.service" << EOF
[Unit]
Description=Back up Job Tracker

[Service]
Type=oneshot
ExecStart=/usr/bin/env bash "$REPO_ROOT/job-tracker" backup --reason daily
EOF
    cat > "$SYSTEMD_USER_DIR/job-tracker-backup.timer" << EOF
[Unit]
Description=Back up Job Tracker every day

[Timer]
OnCalendar=*-*-* 20:00:00
Persistent=true

[Install]
WantedBy=timers.target
EOF
    systemctl --user daemon-reload
    systemctl --user enable --now job-tracker-backup.timer > /dev/null
    say "Job Tracker is backed up every day at 20:00 to $(backup_root '')"
}

remove_setup() {
    rm -f "$APPLICATIONS_DIR/job-tracker.desktop" "$ICONS_DIR/192x192/apps/job-tracker.png" \
        "$ICONS_DIR/512x512/apps/job-tracker.png"
    if command -v systemctl > /dev/null 2>&1; then
        systemctl --user disable --now job-tracker-backup.timer > /dev/null 2>&1 || true
        rm -f "$SYSTEMD_USER_DIR/job-tracker-backup.service" "$SYSTEMD_USER_DIR/job-tracker-backup.timer"
        systemctl --user daemon-reload || true
    fi
    success 'Removed the app menu entry and the daily backup.'
}

cmd_setup() {
    if [[ ${ARGS[0]:-} == remove ]]; then remove_setup; return; fi
    printf '\n'
    success 'Job Tracker setup'
    printf '\n'
    install_desktop_entry
    install_backup_timer

    # Docker without sudo: the user has to be in the docker group (the scripts and the timer call docker directly)
    if ! docker_running && ! { id -nG 2> /dev/null || true; } | tr ' ' '\n' | grep -qx docker; then
        warn 'To use Docker without sudo, add yourself to the docker group, then log out and in again:'
        say '  sudo usermod -aG docker $USER'
    fi
    local lan
    lan=$(address_for_other_devices)
    printf '\n'
    if [[ -z $lan && -n $(app_bind) ]]; then
        say "Other devices cannot open it: APP_BIND=$(app_bind) in .env keeps it to this computer."
    else
        lan=${lan:-<this computer\'s IP address>}
        say "On other devices in the same network, while Job Tracker runs: http://$lan:$APP_PORT"
        say 'Docker opens the port past firewalls such as ufw; APP_BIND=127.0.0.1 in .env keeps it to this computer.'
    fi
    printf '\n'
    success 'Done. Start Job Tracker from the app menu, or: ./job-tracker start'
}

# ---------------------------------------------------------------- dispatch

COMMANDS=(start stop backup update restore rollback setup)
DESCRIPTIONS=(
    'Start Job Tracker and open it in the browser'
    'Stop Job Tracker (the data is kept)'
    'Back up the data now'
    'Back up, then update to the newest version'
    'Restore a backup (the newest, or a folder you give)'
    'Undo the last update: the previous version and its data'
    'Set up the app menu entry and the daily backup (once)'
)

show_help() {
    printf '\n'
    success 'Job Tracker'
    say 'Usage: ./job-tracker [command]   (without a command: a menu)'
    printf '\n'
    local i
    for i in "${!COMMANDS[@]}"; do printf '    %-9s %s\n' "${COMMANDS[$i]}" "${DESCRIPTIONS[$i]}"; done
    printf '\n'
}

run_command() {
    case $1 in
        start | stop | backup | update | restore | rollback | setup) "cmd_$1" ;;
        help | -h | --help) show_help ;;
        *) problem "Unknown command '$1'."; show_help; exit 1 ;;
    esac
}

show_menu() {
    local choice i
    while true; do
        clear 2> /dev/null || true
        printf '\n'
        success 'Job Tracker'
        printf '\n'
        for i in "${!COMMANDS[@]}"; do printf '    %d  %s\n' $((i + 1)) "${DESCRIPTIONS[$i]}"; done
        printf '    Q  Close\n\n'
        read -r -p '  Choose: ' choice || break
        [[ -z $choice || $choice =~ ^[qQ]$ ]] && break
        if [[ $choice =~ ^[0-9]+$ ]] && ((choice >= 1 && choice <= ${#COMMANDS[@]})); then
            printf '\n'
            # Its own process, so a failing action ends there, not the menu (a subshell under || would ignore set -e)
            bash "${BASH_SOURCE[0]}" "${COMMANDS[$((choice - 1))]}" || true
            printf '\n'
            read -r -p '  Press Enter to return to the menu ' _ || break
        fi
    done
}

COMMAND=''
while [[ $# -gt 0 ]]; do
    case $1 in
        --no-browser) NO_BROWSER=1 ;;
        --force) FORCE=1 ;;
        --pause) PAUSE=1 ;;
        --to) DESTINATION=${2:?--to needs a folder}; shift ;;
        --keep) KEEP=${2:?--keep needs a number}; shift ;;
        --reason) REASON=${2:?--reason needs a text}; shift ;;
        -*) [[ $1 =~ ^(-h|--help)$ ]] && { show_help; exit 0; }; problem "Unknown option '$1'."; show_help; exit 1 ;;
        *) if [[ -z $COMMAND ]]; then COMMAND=$1; else ARGS+=("$1"); fi ;;
    esac
    shift
done

# An unexpected error (set -e) from the launcher's window: keep the window open so the message can be read
trap 'code=$?; if [[ $code -ne 0 && $PAUSE -eq 1 && $PAUSED -eq 0 ]]; then problem "Job Tracker stopped with an error (see above)."; pause_if_asked; fi' EXIT

if [[ -z $COMMAND ]]; then
    show_menu
else
    run_command "$COMMAND"
    pause_if_asked
fi
