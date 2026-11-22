# Yui and Kai Planner App

A planner for two people whose working hours don't line up. It puts both schedules side by side, finds the hours you're both free, and keeps plans, notes, moods and ideas for your time together in one place. It installs on your phone as "Yui & Kai".

<p>
  <img src="screenshots/calendar.png" width="260" alt="Calendar view: shifts and sleep for both people across the month, and the hours you're both free on the selected day">
  &nbsp;
  <img src="screenshots/dates.png" width="260" alt="Dates view: the free time you share over the next three weeks, and the plans coming up">
</p>

*The Calendar and Dates views, with made-up data.*

## What it does

- **Today:** where each of you is right now (at work, asleep or free), an energy battery based on sleep, your moods, the next plan, and a question of the day for both of you.
- **Calendar:** shifts, classes, sleep and weekly routines for both people, including overnight shifts. Each day shows when you're both free.
- **Dates:** the free time you share over the next three weeks, plans you can add photos to for a scrapbook, and a jar of date ideas.
- **Notes (Pillow Mail):** notes that wait to arrive until the other person is awake or off work.
- **Us:** days together, birthdays and anniversaries, a shared to-do list, and a gift list that only its owner can see.
- **What-If:** pretend a shift away and see how much more time together you'd get.
- It installs as an app, opens without a connection, and exports to your calendar as an `.ics` file.

## How it's built

Plain HTML, CSS and JavaScript modules: no framework and no build step.

- `js/schedule.js` is the schedule model. It works out when each person is busy, including overnight shifts that spill into the next day, and finds shared free windows of at least 90 minutes within waking hours.
- `js/shifts.js` holds the shift features built on that model: when Pillow Mail arrives, handoffs, What-If, how well a date fits, energy, the Orbit Clock, and which cards Today shows.
- `js/session.js` keeps the sign-in for the length of a tab and holds saves that couldn't reach the server, so nothing is lost offline.
- `sw.js` is the service worker that lets the app open without a connection.

Changes show straight away and sync in the background. Photos are shrunk on the phone before upload, which also removes their location data.

## The server

The app saves through a small API under `/api/`: sign-in, syncing the shared state, saving changes, and photos. It ran as Netlify Functions. That server code isn't part of this repository, so on its own the app stops at its sign-in screen.

## Run locally

The scripts are ES modules, so serve the folder rather than opening the file:

```bash
npx serve .
```
