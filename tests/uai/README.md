# Play The Orchard with the shared UAI terminal

This local Phase 1 experiment runs the JSON edition through the built-in Classic parser.
Use Node.js 24 or newer in the Classic Adventure Kit repository. The normal `cak` player
and the TypeScript edition are unchanged.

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

## Play

```sh
node tests/uai/orchard.ts ansi
```

Use `plain` for a scrolling TTY or omit the argument for automatic selection.
Press Enter at the tree. Try `open gate`, `east`, `look` and `examine hive` on separate
lines. Use `:save hives`, answer `white`, then try `examine it`. Use `:restore hives`
to return to the question. Try `red`, `lift roof`, `:undo`, `:redo`, `:restart` and
`:quit`. The shared terminal keeps its named saves in memory until you quit.

## What this checks

- The named `engine` from `classic-adventure-kit/engine` reads JSON bytes from a
  `GameSource`. The launcher supplies only Orchard's entry file. The separate
  `openGame` test checks a listing, explicit selection for `adventure.json` and
  discovery for `.cak.json`. Executable TypeScript and AI parsing are outside this proof.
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
