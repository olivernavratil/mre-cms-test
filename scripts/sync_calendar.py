#!/usr/bin/env python3
"""Pull the published MRE Outlook calendar (ICS) into _data/events.yml.
Run by .github/workflows/sync-calendar.yml. Standard library only."""
import json, re, sys, urllib.request
from datetime import date, datetime, timedelta

def settings_url():
    for line in open("_data/settings.yml", encoding="utf-8"):
        m = re.match(r"\s*calendar_ics:\s*[\"']?([^\"'\s]+)", line)
        if m:
            return m.group(1)
    sys.exit("calendar_ics not found in _data/settings.yml")

def unfold(text):
    return re.sub(r"\r?\n[ \t]", "", text).splitlines()

def unescape(v):
    return (v.replace("\\n", " ").replace("\\N", " ").replace("\\,", ",")
             .replace("\\;", ";").replace("\\\\", "\\").strip())

def parse(text):
    events, cur = [], None
    for line in unfold(text):
        if line == "BEGIN:VEVENT":
            cur = {}
        elif line == "END:VEVENT":
            if cur is not None:
                events.append(cur)
            cur = None
        elif cur is not None and ":" in line:
            key, val = line.split(":", 1)
            cur[key.split(";")[0] + ("|date" if "VALUE=DATE" in key else "")] = val
    return events

NOT_POINTS = re.compile(r"\b(no|not for|zero|0)\s+points?\b", re.I)
POINTS = re.compile(r"\bpoints?\b", re.I)

def is_points(text):
    """Counts as a points opportunity if 'point' or 'points' appears anywhere,
    unless it says something like 'no points'."""
    return bool(POINTS.search(text)) and not NOT_POINTS.search(text)

def first_url(text):
    m = re.search(r"https?://[^\s<>\"']+", text)
    return m.group(0).rstrip(".,);") if m else ""

def first_line(text):
    """The opening sentence or two of the event notes, capped at about 160 characters."""
    text = re.sub(r"https?://\S+", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    out = ""
    for sent in re.findall(r"[^.!?]+[.!?]?", text):
        if out and len(out) + len(sent) > 160:
            break
        out += sent
        if len(out) >= 60:
            break
    out = re.sub(r"\s*[^.!?]*:\s*$", "", out).strip()
    return out if len(out) <= 160 else out[:157].rstrip() + "..."

def fmt_time(dt):
    h = dt.hour % 12 or 12
    return "%d:%02d %s" % (h, dt.minute, "AM" if dt.hour < 12 else "PM")

def main():
    req = urllib.request.Request(settings_url(), headers={"User-Agent": "mre-site-sync"})
    text = urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")
    rows = []
    for e in parse(text):
        name = unescape(e.get("SUMMARY", ""))
        if not name:
            continue
        where = unescape(e.get("LOCATION", ""))
        if where.lower() in ("tbd", "location tbd", "tba"):
            where = ""
        desc = unescape(e.get("DESCRIPTION", ""))
        points = is_points(name + " " + desc)
        note, link = first_line(desc), first_url(desc)
        speaker = bool(re.search(r"speaker", name, re.I)) and not points  # "Tabling before Speaker Series" is a points event, not a talk
        if "DTSTART|date" in e:
            s = datetime.strptime(e["DTSTART|date"][:8], "%Y%m%d").date()
            end = e.get("DTEND|date")
            last = (datetime.strptime(end[:8], "%Y%m%d").date() - timedelta(days=1)) if end else s
            d = s
            while d <= max(last, s):
                rows.append((d, "00:00", "All day", name, where, points, note, link, speaker))
                d += timedelta(days=1)
        elif "DTSTART" in e:
            raw = e["DTSTART"].rstrip("Z")
            dt = datetime.strptime(raw[:15], "%Y%m%dT%H%M%S")
            rows.append((dt.date(), dt.strftime("%H:%M"), fmt_time(dt), name, where, points, note, link, speaker))
    rows.sort()
    out = ["# AUTO-GENERATED from the MRE Outlook calendar. Do not edit here; add events in Outlook.",
           "# Updated by .github/workflows/sync-calendar.yml"]
    for d, _, t, name, where, points, note, link, speaker in rows:
        out.append("- date: %s" % d.isoformat())
        out.append("  time: %s" % json.dumps(t))
        out.append("  name: %s" % json.dumps(name, ensure_ascii=False))
        out.append("  where: %s" % json.dumps(where, ensure_ascii=False))
        out.append("  points: %s" % ("true" if points else "false"))
        out.append("  note: %s" % json.dumps(note, ensure_ascii=False))
        out.append("  link: %s" % json.dumps(link))
        out.append("  speaker: %s" % ("true" if speaker else "false"))
    open("_data/events.yml", "w", encoding="utf-8").write("\n".join(out) + "\n")
    print("wrote %d events" % len(rows))

if __name__ == "__main__":
    main()
