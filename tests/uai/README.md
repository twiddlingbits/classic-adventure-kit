# Play The Orchard with the shared UAI hosts

This experiment runs both editions through the shared terminal and local game server. Use Node.js 24
or newer in the Classic Adventure Kit repository. The native `cak` player defaults to JSON in a game folder.
Choose `--typescript` to play the reviewed TypeScript edition.

## Set up the experiment

Use an already built Universal Adventure Interface checkout with the `/server` and `/web` exports. Copy its package manifest
and distribution into the ignored dependencies directory **after** installing Classic.
These PowerShell commands leave the shared checkout and both lockfiles alone. The browser check uses installed Chrome or the executable specified by `CHROME_PATH`.

```powershell
npm ci
$uai = 'C:/universal-adventure-interface'
$copy = 'node_modules/universal-adventure-interface'
New-Item -ItemType Directory -Path $copy -Force | Out-Null
Copy-Item "$uai/package.json","$uai/dist" $copy -Recurse -Force
Copy-Item "$uai/node_modules/import-meta-resolve" node_modules -Recurse -Force
npm run test:uai
```

## Audit every Classic adventure

Use a UAI build that includes `/walk` and a reviewed source checkout of Lantern Games. This audit runs TypeScript with your permissions. Run it without credentials.

```powershell
$env:AI_ADVENTURE_CATALOG = 'C:/lantern-games'
node tests/uai/parity.mjs
npm run test:all
```

[The audit](parity.mjs) runs every adjacent walkthrough natively. It passes complete command and control scripts to the shared walkthrough runner, including Enter at a title screen. It checks questions in the prompt, preserves the seed during session creation and keeps `state`, `placements` and `skipped` assertions in the native runner. A script containing direct actions stays native as a whole. Removing those steps would change what later commands mean. The report names these scripts and counts the affected inputs and assertions.

The audit also runs the archived command routes in each format. It checks the public opening, location, objects, exits, inventory, status, outcome, score and recorded phrases. For a historical compound it verifies the free refusal and sends the [reviewed single commands](../comparison/stories/single-inputs.mjs), stopping at a refusal. The native comparison still checks internal object placement and game variables. The audit fails if an edition lacks a public route.

In the local audit, 13 paired adventures and the TypeScript-only Midnight Aviary passed 209 native walkthrough runs. The shared runner passed 15 command and control scripts and 82 historical routes across those editions. The other 194 native runs included direct actions. These counts include each edition separately.

## Local browser preview (requires the shared player assets)

Use the same session factory as the terminal. For example, run this from the repository root after setup.

```sh
node --input-type=module -e "import { runServer } from 'universal-adventure-interface/server'; import { createSession } from './tests/uai/orchard.ts'; console.log((await runServer({createSession})).url)"
```

Open the printed loopback URL. Stop the preview with Ctrl+C. Named saves last until the preview stops. The preview has no model service.

For TypeScript, use the fixed import in [trusted.ts](trusted.ts) and supply `createSession: () => engine.createSession(source)`. Keep the browser unaware of source paths and code approval.

## Phase 3 · Game entries

Game folders use `adventure.cak.json` and `game.cak.ts`. Standalone games can use
names such as `orchard.cak.json` and `orchard.cak.ts`. Only the data suffix is
advertised to UAI. The native launcher can run a reviewed file directly with
`node cli/main.ts play examples/orchard/game.cak.ts --ansi`. The UAI launcher binds a fixed module instead. See the host example at
`universal-adventure-interface/examples/terminal/README.md`.

The [packed sample](packed-orchard.mjs) installs Classic Adventure Kit and both editions of The Orchard offline in a temporary project. Its selectors are `rules` and `code`. Each factory approves exactly one export. The JSON factory reads the shipped rules. The TypeScript factory uses a fixed import compiled by the sample author before packing. The picker can list both editions before the host approves either engine.

## Phase 8 · Server recovery

The [server test](server.mjs) plays both editions through the public game endpoint. It retries opening the gate, follows an exit command from the current view and reloads at “Which hive?”. It checks a named save across restart, answers the question, wins on turn eight and recovers Mrs Finch’s final words after undo and redo. A second visitor starts with an empty save list.

## Phase 9 · Browser picker

The [Chrome test](picker.mjs) serves both editions through one UAI picker on loopback. Filtering and opening a card must leave both engines idle. After Begin, the test opens the gate, clicks the east exit, reloads at the hive question and answers it. Each edition has its own journey in the same browser.

**Local verification.** Classic Adventure Kit 0.9.0 at `e5341f8` and the Universal Adventure Interface 0.1.0-experimental.0 build with archive digest starting `4dfab97c` passed all 24 shared tests. Both editions used the same host without an engine API change. The server recreates sessions on demand, so the pending question, focus and ending must survive in a checkpoint. The local checks cover in-memory storage and offline parsing. They do not exercise a hosted database or a live model.

## Play in the terminal

```sh
node tests/uai/orchard.ts ansi json
node tests/uai/orchard.ts ansi typescript
```

Use `plain` for a scrolling TTY. Running the script without arguments selects JSON and automatic terminal detection.
Press Enter at the tree. Try `open gate`, `east`, `look` and `examine hive` on separate
lines. Use `:save hives`, answer `white`, then try `examine it`. Use `:restore hives`
to return to the question. Try `red`, `lift roof`, `:undo`, `:redo`, `:restart` and
`:quit`. The shared terminal keeps its named saves in memory until you quit.

## Phase 1 · JSON sessions

- The named `engine` from `classic-adventure-kit/engine` reads JSON bytes from a
  `GameSource`. The launcher supplies only Orchard's entry file. The separate
  `openGame` test checks a listing, explicit selection for `ordinary.json` and
  discovery for `.cak.json`. No executable file extension is registered.
- The title is a page. Its Enter acknowledgement costs no turn. The host sends a
  line for each command and uses the input prompt for a pending question. A panel
  can shorten automatic arrivals while keeping explicit LOOK replies.
- The shared host owns the history stacks, save names and restart factory.
  The private checkpoint identifies the exact JSON bytes and edition and carries
  the native state, including the random seed, question and pronoun focus.
  Restore validates a replacement session before switching to it. Even a change in
  JSON whitespace counts as a different build in this experiment.
- `npm run test:uai` checks the public UAI types and exercises the shared controls,
  loader and terminal. It compares uninterrupted play with a fresh Node process
  after every input through victory. `npm test` covers the adapter without needing
  the UAI package. `npm run test:browser` includes a reload at the hive question.

## Phase 2 · Trusted TypeScript and optional language interpretation

The goal is to change the game or supply an interpreter without changing the terminal.
[The trusted launcher](trusted.ts) statically imports the reviewed Orchard module
and exports a UAI `engine` using `bindAdventure(game, {id, entry, build})`. The host
approves that export and its dependencies. Only the bound entry name is accepted.
The engine never imports a path from a listing, compiles bytes or searches for games.
Choose a new build ID when the module or its dependencies change. The proof uses a
fixed ID for one test build. A production build needs its own trusted revision.

The launcher above uses the local parser. A host may pass `{callLanguageModel}` as
the second argument to `engine.createSession`. The host owns model selection, access,
billing and timeouts. The experiment ports the interpretation logic from Take a Lantern's
`classic-parser.ts` and `classic-host.ts` at `fbebb79`. It leaves the website untouched.

1. Try the built-in parser first. A recognized command, a question or a refusal
   from the game is final. A compound line reaches the optional interpreter intact.
2. For eligible unresolved input, request one structured proposal. A quoted line or
   pending question allows one action. An ordinary command allows up to seven.
   A declined proposal can quote words the player actually typed.
3. Run an accepted list once, stopping at the first interruption. The whole submission
   makes one undo decision. A cancelled request commits nothing. No host retries a
   committed action.
4. Checkpoint format 2 includes the ten most recent public observations and any
   ending text. Branches restore their own travel history. Restoring the ending
   returns the final words without firing end rules again.

### Local evidence

`npm run test:uai` exercises both editions with simulated model replies. Both reach
victory on turn eight, restore the pending question and the final reply in a fresh
terminal, and restart at the title. The tests cover interruption, cancellation,
malformed proposals, quoted input and route history. They check what would be sent
to a model and how the response is handled. They make no paid calls and do not
measure live Luna accuracy.
