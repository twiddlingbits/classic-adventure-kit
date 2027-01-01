# Play The Orchard with the shared UAI terminal

This experiment runs both editions through the same shared terminal. Use Node.js 24
or newer in the Classic Adventure Kit repository. The native `cak` player defaults to JSON in a game folder.
Choose `--typescript` to play the reviewed TypeScript edition.

## Set up the experiment

Use the already built Universal Adventure Interface checkout. Copy its package manifest
and distribution into the ignored dependencies directory **after** installing Classic.
These PowerShell commands leave the shared checkout and both lockfiles alone.

```powershell
npm ci
$uai = 'C:/universal-adventure-interface'
$copy = 'node_modules/universal-adventure-interface'
New-Item -ItemType Directory -Path $copy -Force | Out-Null
Copy-Item "$uai/package.json","$uai/dist" $copy -Recurse -Force
Copy-Item "$uai/node_modules/import-meta-resolve" node_modules -Recurse -Force
npm run test:uai
```

## Phase 3 · Game entries

Game folders use `adventure.cak.json` and `game.cak.ts`. Standalone games can use
names such as `orchard.cak.json` and `orchard.cak.ts`. Only the data suffix is
advertised to UAI. The native launcher can run a reviewed file directly with
`node cli/main.ts play examples/orchard/game.cak.ts --ansi`. The UAI launcher
below binds a fixed module instead. See the host example at
`universal-adventure-interface/examples/terminal/README.md`.

The packed test installs Classic Adventure Kit and a compiled Orchard game in a temporary project offline. It plays to victory through the approved export, restarts and checks that an arbitrary `.cak.ts` file cannot run through discovery or either export.

## Play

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
