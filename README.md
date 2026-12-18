# MRE Student Site

The student hub for the Texas A&M Master of Real Estate program. Built with Jekyll on GitHub Pages and edited in Pages CMS (app.pagescms.org). The look comes from the "MRE Student Site" design system.

## Pages

- `index.html`: home. Birthdays, announcements, This Week (Mon–Sun), quick links, point opportunities, jobs.
- `finc-671.html`: Speaker Series schedule with lunch groups and liaisons, liaison duties and kit, Monday class sessions, how points work, adding the MRE calendar.
- `re-club.html`: Aggie Real Estate Club, free membership and this semester's events.
- `resources.html`: career help, offers and pay benchmarks, job boards, academics and advising, student leadership, program staff, good to know.
- `jobs.csv`: every job posting (active or not) as a spreadsheet, for reporting. Open `/jobs.csv` on the site and save it.

## How it works

- Everything students see lives in `_data/*.yml`. Edit it in Pages CMS; each file is one screen there.
- `assets/js/site.js` reads that data in the browser, so past events, ended announcements and closed jobs hide on their own, and the home page always shows the current week.
- `assets/css/site.css` holds the design tokens at the top. Change a value in the design system first, then here.
- `_layouts/default.html` is the shared header, hero and footer. `_includes/contact-card.html` is the Aggie UX contact card.

## Keeping it current

- **Each semester:** update Site settings (semester name, Monday of week 1, breaks), the Speaker Series dates, class sessions and club events.
- **Each week:** add calendar events, point opportunities and announcements as they come up.
- **Jobs:** never delete a posting. Turn off "Show on site" instead, so the CSV keeps the history. Give each new posting the next ID.
- **Hero photo:** upload a wide photo (about 2000px) in Site settings.


## Where things live (source of truth)

| Kind of info | Home | Site |
|---|---|---|
| Anything with a date (events, Speaker Series, points events, ARGUS, club events) | Outlook MRE calendar | Synced every 30 min by `.github/workflows/sync-calendar.yml` into `_data/events.yml` |
| Who's signed up (points slots, lunch + liaisons) | Excel in Teams (02 Points, 03 Speaker Series) | Linked from Site settings |
| Announcements, any-time points, jobs, birthdays, people, links, settings | Pages CMS | Built into the site |

Calendar keywords: "point(s)" anywhere = points opportunity; "Speaker" in the title = Speaker Series; ARGUS/Career/Class/Workshop = Class Sessions; Aggie RE / RE Club = Club events.
Don't edit `_data/events.yml` by hand; it is overwritten by the sync.
Jobs download for reporting: `/jobs.csv` (linked on the Resources page).
