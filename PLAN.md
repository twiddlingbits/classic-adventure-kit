# Classic Adventure Kit implementation plan

The baseline is [the reviewed requirements](REQUIREMENTS.md) at ee77102. The goal is to let an author write a small TypeScript adventure, play it immediately and test it without a service. The website host remains specified here for later implementation in Take a Lantern. No deployment, npm publication or changes to the existing engines, games or saves are part of this work.

**Owner checkpoint.** Phase one includes everything below except the two Colossal Cave adventures. Report results, present the games for personal playtesting and wait for the owner’s playtest before beginning phase two. The review of this plan identified two important boundaries. Keep undo at the host’s line boundary and distinguish recorded actions from genuine typed input when reporting coverage.

## UAI local phases 8 and 9

- Install the packed Classic engine and an Orchard sample package outside the checkout. Read both listings without starting a game. Allow only the JSON engine and one fixed, compiled TypeScript export.
- Give each preview the same shared server with a fresh session factory for the selected edition. Test independent visitors, recovery at the hive question, undo, redo, restart and the authored ending. Compare the browser with the existing terminal route.
- Use only the shared UAI listener, controls and player. Preserve the native launchers and offline tests. Use loopback and offline fixtures without model services.

## UAI local phase 3

- Use `adventure.cak.json` and `game.cak.ts` as folder entries. Move both files together with the launcher and walkthrough references. Leave helpers, tests and historical inputs under their existing names.
- Keep automatic loading data-only. Exercise a reviewed TypeScript file with the native CLI, then compile the same source and bind it to an approved UAI export in a packed consumer. Verify that unapproved entries cannot select code.
- Compare the paired games and both terminal displays. Run standalone, browser, package and UAI checks plus the full suite against the reviewed `lantern-games` checkout. Keep the old release pin until the new repository has a reviewed release revision.

## Repository and boundaries

- `src/` is the portable library. A typed definition provides the starting world and registers actions, checks and events per session. The session owns the mutable world, placements, author variables, random sequence and questions. A view is a detached projection. Only snapshots include private state. A shared command runner resolves the next action against the latest view. The single-action engine knows nothing about a command queue. A host can provide an optional single-action interpreter for unfamiliar wording. No model, network, terminal or filesystem imports belong in this layer.
- `cli/` contains the two Node 24 hosts and walkthrough command. Share loading, host controls, save slots and transcript handling. Use native TypeScript loading outside node_modules. Keep ANSI rendering and terminal lifecycle separate from gameplay and from the plain stream.
- `examples/orchard/` contains a one-file teaching game with JSON and TypeScript tests. Ship it with the compiled npm library and CLI. `games/<name>/game.cak.ts` contains one portable TypeScript definition per port, with walkthroughs in the adjacent `tests/` folder. Use descriptive local helpers for puzzle logic. Keep game-specific mechanics out of the package.
- `tests/` covers core behavior, parsing, shell processes, package installation and browser execution. `tests/comparison/` holds independent reference checks for the ports. `docs/` records author guidance, sources, differences and verification. Keep generated build output, temporary files, saves and private sessions out of Git.

## Work and verification

1. Review this plan independently for simplicity, portability and test coverage. Establish a strict TypeScript build, a single package entry and clear local test commands. Resolve the open clock choice with one turn for successful custom actions by default and a free-action option. Refusals normally cost zero. An adventure may opt into historical timing.
2. Implement the session, standard actions, registration hooks, validation, state isolation and deterministic snapshots. Test a blocked and later allowed action, invalidation by a hook, early endings, repeated WAIT, restoration during a question and undo after a partial command. Verify stale and fabricated references cannot bypass checks.
3. Add default parsing, retro modes, literal arguments, pronouns, clarifications and local-first AI fallback. Test the same action from text, direct selection and a simulated model. Check magic words, negative intent, quoted separators and hidden state. No paid model calls.
4. Build both shells, title and walkthrough support. Test real piped and interactive sessions, resize, input history, save exchange and invalid files. Verify a clean installation of the packed artifact and run the same example in a real browser without a server-side game runtime.
5. Port all ten active Classic examples from AI Adventure 7eaa52e and The Hollow That Answers from the catalog at 9de3bce. Include the teaching template and the revised archived Salt on the Horn fixture. Preserve original public story text, map IDs, mechanics and alternate outcomes. Do not use the old interpreter, recorded responses or command traces to run the games. Document provenance and material differences. Compare the archived earlier Salt draft to the revision.
6. Use structured actions for most walkthrough steps and check the resulting game state directly. Keep a shorter set of player-input tests for the parser and a typed winning route per game to verify the vocabulary. Exercise refusals, hazards, loss, recovery and restore where applicable. Independent reviewers compare against the original case files and state transitions separately from the walkthroughs. Record command substitutions, uncovered cases and observed mismatches. Fix the causes and rerun the checks.
7. Review code independently for correctness, API clarity, architecture and unnecessary complexity. Update requirements and guides from the tested implementation. Record outcomes, limitations and changes relative to the baseline. Keep commits local.

## Addition during playtesting

Formalize the host-facing interface independently of the TypeScript engine. Keep the current loader and add a test with an opaque save format. Simulate a different replica on every move. Verify questions, undo, repeat requests and concurrent writers. Document the storage contract without building a service or importing the JSON engine. See the [host guide](docs/architecture.md), [port inventory](docs/ports.md) and [test results](docs/verification.md).

## Phase two after personal playtesting

Apply the same port and review process to Colossal Cave Original and 350. Consider separate specifications for their maps, special commands, clocks, encounters and scoring before implementation.
