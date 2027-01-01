# Classic Adventure Kit project instructions

**Writing about Classic Adventure Kit**

Read and use [Describing Classic Adventure Kit](docs/project-description.md) when writing or revising READMEs, GitHub repository descriptions, npm listings, Reddit posts, articles, announcements and other public copy. Choose the description that fits the space and adapt it to the audience. Verify feature and availability claims against the release you’re describing.

## Find the relevant source

Read [the requirements](REQUIREMENTS.md), [host and engine architecture](docs/architecture.md) and the [two-format plan](docs/dual-engine-plan.md) before changing the kit. For verbs and time, also read the [direct action plan](docs/action-plan.md) and [TypeScript reference](docs/typescript-reference.md). Keep shared facts in their owning repository. Link to the source or derive a copy at build time. Review dependent guides, examples and packaging after a change. Keep the [system source map](docs/architecture.md#source-map) aligned with the files under `src/` and `cli/`.

For adventure work, read the [shared authoring guide](docs/authoring.md), [puzzle design](docs/puzzle-design.md), [testing](docs/testing.md) and the relevant [TypeScript](docs/typescript.md) or [JSON rules](docs/json-rules.md) guide. Read the [port comparison notes](docs/ports.md) before changing a port.

For every puzzle, [support the words players will try](docs/commands.md#support-the-words-players-will-try). List likely commands before coding, implement equivalent phrasings and test them through the local parser. Use blind playtest logs to find and fix missed wording. [Test the clue and the wrong object](docs/commands.md#test-the-clue-and-the-wrong-object) before declaring a puzzle complete.

## One teaching adventure

Ship only *The Orchard* in npm. Use the same JSON and TypeScript editions, shared walkthroughs and TypeScript tests for the README, first edit, play, testing and host tutorials. Draw examples from the game whenever possible. If a feature needs a different example, show the smallest useful snippet without introducing another game. Exercise runnable examples from the printed text in `tests/package.mjs`.

Start the [author workflow](docs/authoring.md#install-the-kit) with `npx -y classic-adventure-kit create orchard` in the parent folder. Run subsequent `npx cak` examples from inside the new project. Use explicit edition flags for format-specific lessons. Keep source checkout commands separate.

Keep test games here and document [what each game tests](docs/ports.md). Link to published games as optional advanced references. No lesson should require a second checkout. When the starter changes, check both editions, [generated project instructions](docs/starter.md), guides, README, packed tests, release workflow and Take a Lantern’s derived instructions together. Include changes to the adventure in the owner’s playtest.

## Published games

The [UAI Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog) owns published Classic games. Submit one complete `<id>-classic/` folder with `listing.json`, `cover.webp` and either or both editions. Include `adventure.json` for JSON and `game.ts` with its sibling `.ts` helpers for TypeScript. Authors can include shared `tests/*.json` walkthroughs. Maintainers add any missing walkthroughs before publication. Follow the catalog’s [submission checklist](https://github.com/twiddlingbits/universal-adventure-catalog/blob/main/docs/contributing.md).

## Boundaries

- Follow the [parser requirements](REQUIREMENTS.md#the-host-owns-parsing) when adding command support. Keep the host contract, movement, visibility, timing, save format and line runner common. Put story rules and wording in the game. Keep Node APIs and terminal details in the host.
- Use the [single-action lifecycle](docs/architecture.md#from-one-line-to-one-action). Keep one handler per verb. The host resolves words to IDs with a parser. Keep execution independent of player text and parser callbacks. Game rules should normally accept objects in reach whether carried or nearby. Get the owner's agreement before changing the behavior that the requirements specify. Record approved changes and the tests that verify them.
- Follow [the host interface](docs/hosting.md#the-host-interface). Every host gets the same view and ordered reply parts. Mark automatic locations and explicit replies at their source. Keep host controls, confirmation text and display choices in the host. Test that LOOK and authored lines stay in the story when a scene panel is visible.
- The optional AI parser receives public vocabulary, action meanings and visible references. Use `publicBriefing` to exclude private parser memory. Keep puzzle answers, conditions, saves and tests out of requests. A magic verb can be listed, but the player must supply it.
- Treat TypeScript games as trusted code. Keep JSON declarative. Keep local builds, saves, private drafts, raw transcripts, credentials and scratch work out of Git. Use ignored project-local scratch space. Avoid creating work folders at the root of a drive.

## Verify the work

- Put walkthroughs in the adventure's own `tests/` folder. Share them between paired versions. Test puzzle mechanics with structured actions. Use commands for language behavior. Check a win, a meaningful failure and recovery. Preserve historical evidence independently of the new implementations.
- Run `npm test` for standalone type checks, offline tests and comparisons with the kit’s original games.
- For every full regression and release, run `npm run test:all` with a reviewed catalog checkout at `../universal-adventure-catalog` or set `AI_ADVENTURE_CATALOG`. It includes both editions of published pairs and all historical comparisons. Run `npm run test:catalog` for catalog walkthroughs alone. Review TypeScript and its helpers before running either command. Never test unreviewed submissions with credentials.
- Use `npm run test:walkthrough-coverage` and `npm run test:messages -- --missing` to find omissions. See the [testing guide](docs/testing.md) for limitations. Run `npm run test:coverage` for broader coverage.
- For host, engine or package changes, run `npm run test:browser` and `npm run test:package`. Check both shells and both game formats. Edit source files and rebuild generated output.
- For substantive changes, have the plan, implementation and game parity reviewed independently. Record evidence and unresolved differences. Recommend [recording playtests](docs/playtesting.md#record-a-playtest) with `--log` for human and AI players. Get agreement before recording human input. Invite players to use [`/note`](docs/playtesting.md#add-a-player-note) for feedback. Review all player notes in context and distinguish player suggestions from your own conclusions. Separate scripted results from player observations, entertainment feedback and optional challenges. Identify any live model use.
- Commit related work together. Push, publish or deploy only as the owner requests. A push does not authorize a package release or website update.
- For an authorized npm publication, follow [Release the kit](docs/releasing.md). Pin the reviewed catalog commit in the workflow and run it in a separate job from packaging and publishing. Match every verified npm version to a Git tag and GitHub Release on the tested commit. Check downstream hosts against the published package.
