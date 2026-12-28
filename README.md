# due and do

a cozy, stained-glass academic planner and focus timer built with the goal of tying every study session to your actual grades/evaluations.

**live demo: [https://due-and-do.vercel.app/](https://due-and-do.vercel.app/)**

> **tip for trying it out:** click **Load Demo Semester** on the first screen so you don't have to add courses by hand. it drops in sample classes, exams, tasks and past focus sessions right away.

## screenshots

|                      dashboard                       |           courses and weighted grades            |
| :--------------------------------------------------: | :----------------------------------------------: |
| ![dashboard screenshot](./screenshots/dashboard.png) | ![courses screenshot](./screenshots/courses.png) |

|                    tasks                     |                    focus timer                     |
| :------------------------------------------: | :------------------------------------------------: |
| ![tasks screenshot](./screenshots/tasks.png) | ![focus timer screenshot](./screenshots/focus.png) |

## what it is & what it does

`due & do` is a local-first web app for keeping track of classes, weighted exams/assignments, homework tasks, and timed study blocks - all in one place with no account or backend required. This is an early first version (more details in motivation) so features are limited (for now >:D)

## main features

**dashboard:** shows your highest-priority "Up Next" task (scored using exam weight, due date, and time left), quick clickable counts for Courses / Active / Done, and a checklist where you can jump straight into a focus session for any task.

**courses & grade math:** create classes with custom stained-glass palette colors and target grades, add weighted evaluations, edit scores inline, and automatically see your current weighted standing and remaining weight.

**tasks:** add, edit, complete, and delete tasks linked to courses (and evaluations), filter by status (`All` / `Active` / `Done`) or course, search live, and hit **Undo** on the 5-second toast if you accidentally delete something.

**focus timer:** drift-free countdown timer (using `Date.now()` timestamps instead of relying only on `setInterval`), 15 / 25 / 50 min presets, session goal notes, a distraction counter, live countdown in the browser tab title, a synthesized Web Audio chime when time is up, and a recent sessions log.

**local-first and portability:** everything saves automatically to `localStorage`, and you can export or import your data as a validated `.json` backup from the sidebar.

**keyboard shortcuts:** `1`–`4` to switch views, `/` to jump to task search, and `n` to jump to the new task input.

**responsive and accessible:** stacks cleanly on tablet/mobile widths, supports `:focus-visible` outlines, and respects `prefers-reduced-motion`.

## how to run it locally

you'll need [node.js](https://nodejs.org/) installed.

1. **clone the repo**

    ```sh
    git clone https://github.com/vbanezca/due-and-do.git
    cd due-and-do
    ```

2. **install dependencies**

    ```sh
    npm install
    ```

3. **start the dev server** (runs on `http://localhost:5173`)

    ```sh
    npm run dev
    ```

4. **optional testing**

    ```sh
    npm test
    ```

## motivation

i'm a very organized and nitpicky person and i usually organize my classes and to-do in Notion but i noticed that my todos and my evaluations lived two worlds apart, first i checked my evaluations for this week and then my todo list. the todo list was most of the time not reflecting the tasks i needed to do for those evaluations.
and then with everything piling up, how do i prioritize tasks? with their associated evaluation, so it was a back and forth prone to errors and missed priorities. and given the chance give it a pretty ui was a bonus.

i'm also learning more about html, css and js so it was more learning how to do things in code that developing a complex idea. this first version doesn't quite achieve everything i want it to do. but i have planned more features for future v2 and v3 versions.

## tech stack

i actually wanted to learn the languages before i jump into a framework so no framework was used for this project

**[typescript](https://www.typescriptlang.org/)** using a full vanilla template, **[vite](https://vite.dev/)** for dev server and production builds, **[web audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)** for the synthesized completion chime (no external audio files), **`localStorage`** for automatic client-side persistence + JSON export/import, **[vitest](https://vitest.dev/)** for unit testing the grade math, priority ranking, timer logic, and storage layer (13 passing tests), **[lucide-static](https://lucide.dev/)** for 4 simple UI icons

## how it was made (and stuff i had to fix)

the project is split into small folders so logic and UI don't get tangled up:

```text
src/
├── constants/ # named stained-glass course color palette
├── engine/ # pure logic: grade math, priority ranking, timer, web audio chime
├── store/ # app state, localStorage persistence, demo data, JSON backup
├── types/ # typescript interfaces
├── ui/ # dashboard, courses, tasks, focus views, shortcuts, inline SVGs
└── styles/ # modular CSS (tokens, glass, bevels, views, responsive)
```

the main stuff i had to fix was the ui specially the stained glass ui, i even refactored from using svg paths to using css shapes because it was simpler to understand and read.

## AI disclosure

i used gemini as a planning and guidance assistant while building this (mostly for breaking down milestones, CSS and SVG geometry snippets). i also ran a read-only code audit on a separate copy of the folder using Antigravity before shipping v1 to catch integration bugs like mismatched IDs, unescaped inputs, etc.
