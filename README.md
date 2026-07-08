# Fitness OS

Ein lokal-first Fitness-Betriebssystem: Das Onboarding baut ein Trainings-Baseline, der Planer
macht daraus einen Wochenplan, jeder Tag passt die Session an die Tagesform an, Workouts und
Mahlzeiten werden geloggt, und die Woche schließt mit einem Review ab.

A local-first personal fitness operating system. Onboarding builds a training baseline, the
planner turns that baseline into a weekly plan, a daily readiness check adapts each session to how
you actually feel, workouts and meals get logged, and the week closes with a review. FastAPI
backend, React SPA, runs on your own machine.

Live demo: `fitness.oliverhoffmann.net` (private, password-protected — access on request).

## Screens

<p align="center">
  <img src="docs/screenshots/01-today.png" width="30%" alt="Today: a readiness check-in that adapts the session">
  <img src="docs/screenshots/02-plan.png" width="30%" alt="Plan: a generated training week with hard and easy days">
  <img src="docs/screenshots/03-session.png" width="30%" alt="A session: exercises, sets, and a low-energy adaptation">
</p>

## Stack

- **Backend:** Python, FastAPI, a JSON file store with atomic writes (no database)
- **Frontend:** React + TypeScript, Vite, a seven-tab single-page app
- **Training math:** a Daniels VDOT engine (race time to VDOT to E/M/T/I/R training paces), pure
  and fully offline

## Run it

Backend needs Python 3.12+, the frontend build needs Node 20+.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
./run.sh              # builds web/dist if missing, serves SPA + API on http://localhost:8040
```

For development with hot reload: `./dev.sh` runs the API on 8040 and the Vite dev server on 5173
with `/api` proxied.

## Tests

```bash
.venv/bin/python -m pytest api -q     # 179 passed
cd web && npx vitest run              # 79 passed
```

## What's inside

| Module | What it does |
|---|---|
| `interpreter.py` | Turns onboarding answers into the planning baseline (VDOT plus pace zones) |
| `vdot.py` | Daniels VDOT engine: race time to VDOT, VDOT to training paces, pure math |
| `readiness.py` | Daily readiness scoring with a transparent factor breakdown and recovery guidance |
| `planner/` | Five-step plan builder: skeleton pick, hard-session capping (~80/20 polarized), day placement, session assembly, skill weaving, with a marathon mesocycle mode |
| `nutrition.py` | Macro target math and day scoring |
| `analytics.py` | Domain scores, PRs, load mix, streaks, muscle volume |
| `review.py` | Weekly review from plan, workouts, readiness and nutrition, with one suggested adjustment |

The web app has seven tabs: onboarding, Today (readiness plus the adapted session), Plan, Skills
(handstand, muscle-up, pistol squat progressions), Food, Progress, and Settings.

## Status

Working end to end and in personal daily use. The state layer is JSON files on disk, which keeps
it private and portable. Next steps are mobile-web polish and an optional login so it runs from the
phone.

## How it was built

I did the concept, the product decisions, and the sign-off myself; the implementation was written
together with AI coding agents (Claude Code and Codex). The design targets, the training science,
and what "done" means at each step are mine.
