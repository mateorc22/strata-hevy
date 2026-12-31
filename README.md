# Strata

**Raise your muscles above the surface.** Strata reads your Hevy history, shows how many weekly sets each muscle really gets, and turns the gap into a routine that is ready to train in Hevy.

| Shape | Plan | Body | Week |
| --- | --- | --- | --- |
| ![Shape](docs/shape.png) | ![Plan](docs/plan.png) | ![Body](docs/body.png) | ![Week](docs/week.png) |

Built for [Hevy Labs](https://www.hevyapp.com/labs). An independent project, not made or endorsed by Hevy. In English and Spanish, kilos and pounds, light and dark.

## What it does

- **Shape.** Every muscle has a surface level: the weekly sets you want for it. Below it, the muscle is under water. Drag it up, or send them all to the surface at once. *Where your sets come from* shows which exercises feed each muscle, and how much of it is only indirect work.
- **Plan.** First, everything that is missing to reach your targets: sets, reps and minutes, whatever time you have. It only depends on your kit and on the exercises you accept: your usual ones, new ones that suit your habits, or the fastest route. Then, a roadmap: say how many sessions a week and how long, and the same work is split into sessions and weeks.
- **One routine in Hevy.** *Start now* puts session 1 into a routine called "Strata". When you finish it in Hevy, the next session goes into the same routine, so it takes a single slot on the free plan. You can see what will change before each update.
- **Body.** Which muscles are ready to train today, how much each one works against its level, and how your training is balanced. Mark where something bothers you, from 0 to 10, and the plan works around it. Those marks never leave your browser.
- **Progress.** Your last 12 weeks at a glance, muscle by muscle, plus the routines and exercises you started and dropped, and entries that look like typos.
- **Week.** A newspaper front page about your training week, kind or cruel, to share as an image.

The picture comes in eight themes (terrain, city, forest, ice cream, cake, castle, burrow and rocket). Choose one in Settings.

## Try it

Open [strata-hevy.mateorc22.workers.dev](https://strata-hevy.mateorc22.workers.dev): it starts with an invented athlete, so everything works without an account. Press **Connect** to use your own Hevy data. Nothing is written to Hevy until you press **Start now**.

## How it decides

There is no AI. The same data always gives the same routine.

- A set counts 1 for the primary muscle and 0.5 for secondary ones, using the muscle groups in Hevy's catalogue. Warm-up sets do not count.
- The baseline is your average over the last four full weeks.
- How close you train to failure is estimated from your best marks and from how much your reps drop between sets. With a single session Strata says it does not know. You can correct the estimate on any exercise.
- Minutes come from your real pace (workout length divided by sets), adjusted by type: barbell work counts 25% longer, core 25% shorter.
- The roadmap never changes the total. A session holds 8 sets per muscle and 4 per exercise at most.
- Recovery is estimated from sets and hours: 18 to 72 hours, longer the more sets a muscle got.
- Discomfort: 1 to 2 keeps the exercises but adds no reps, 3 to 5 removes what loads the area most, 6 or more removes everything that touches it.

### What it cannot know

- How hard a set felt, unless your history shows it.
- Joint load per exercise is a hand-made table of 63 exercises (`public/datos.js`), not a measurement.
- Your real fatigue. Recovery is a rule of thumb, and how you feel comes first.
- Targets are weekly. If the roadmap takes several weeks, the app says how many sessions a week it would take to stay there.
- Ten sets a week is a starting point, not a prescription. The level is yours to move.
- It adjusts a workout. It is not medical advice.

## Privacy and safety

- The server stores no user data. Hevy tokens and the username travel in an encrypted (AES-GCM), HttpOnly cookie, and workouts are kept in the user's browser.
- It only writes routines titled "Strata", and checks the title in Hevy before every update.
- Scopes: `read-workout`, `modify-routine` (which includes reading routines) and `read-exercise`.
- After the first read, only changes are requested (`/v1/workouts/events`).
- Disconnecting, or removing Strata in Hevy, deletes the workouts from the browser. See the [privacy notice](public/privacidad.html).

## Run it

```
npm install
npm test
npm run dev
```

To try the Hevy connection locally, copy `.dev.vars.example` to `.dev.vars` and fill it in.

## Deploy

It runs on the Cloudflare Workers free plan, with no build step.

1. In Cloudflare: Workers & Pages, Create, import this repository.
2. In Hevy, create an OAuth app at [developers.hevy.com/apps](https://developers.hevy.com/apps) with the three scopes above and this redirect URI, exactly: `https://YOUR-WORKER.workers.dev/api/vuelta`
3. Put your client ID in `wrangler.jsonc`. In the Worker, Settings, Variables and Secrets, add `HEVY_CLIENT_SECRET` as a secret. Never commit it.

Before step 3, the app accepts a personal Hevy API key so that its owner can test it. Once the OAuth app is configured, personal keys are refused.

The key that encrypts the cookies is generated on first use and kept in a private Durable Object. Nothing else is stored there. Set `SESSION_KEY` to use your own.

## Layout

| Path | What it is |
| --- | --- |
| `src/worker.js` | Sign-in with Hevy and a small, strict set of routes |
| `public/logica.js` | All the calculations, no interface |
| `public/temas.js` | The eight themes, drawn as SVG |
| `public/app.js` | The screens |
| `public/.well-known/` | Lets the optional Android app open this site full screen |
| `test/` | Tests for the calculations, and for the server against a strict fake Hevy |

Code comments are in Spanish. Fonts are served from the app itself, under the SIL Open Font License.
