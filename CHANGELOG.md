## [7.1.0](https://github.com/todoist/comms-cli/compare/v7.0.0...v7.1.0) (2026-12-31)

### Features

- **user:** show the user's language ([#158](https://github.com/todoist/comms-cli/issues/158)) ([082473f](https://github.com/todoist/comms-cli/commit/082473fdc6377a52fc986b9c40609b1e7fbe0d26))

## [7.0.0](https://github.com/todoist/comms-cli/compare/v6.1.1...v7.0.0) (2026-12-08)

### ⚠ BREAKING CHANGES

- **search:** include the --until day and reject dropped filters (#155)

### Bug Fixes

- **search:** include the --until day and reject dropped filters ([#155](https://github.com/todoist/comms-cli/issues/155)) ([535c706](https://github.com/todoist/comms-cli/commit/535c706865d519f7c900b01e3823ccc7c28800b1))

## [6.1.1](https://github.com/todoist/comms-cli/compare/v6.1.0...v6.1.1) (2026-12-04)

### Bug Fixes

- **msg:** mark deleted conversation messages instead of showing them as live ([#151](https://github.com/todoist/comms-cli/issues/151)) ([84056f3](https://github.com/todoist/comms-cli/commit/84056f3420d96d606fd58d56b1cc4a31c1f30177))

## [6.1.0](https://github.com/todoist/comms-cli/compare/v6.0.1...v6.1.0) (2026-12-04)

### Features

- **conversation:** add tdc conversation mark-read ([#147](https://github.com/todoist/comms-cli/issues/147)) ([bda7dcf](https://github.com/todoist/comms-cli/commit/bda7dcf7ff9c72053715620e5c62a1e5bc34c723))
- **conversation:** add tdc conversation mark-unread ([#148](https://github.com/todoist/comms-cli/issues/148)) ([c9c02e8](https://github.com/todoist/comms-cli/commit/c9c02e8ce06cecde08e6d7550c34de8cfbbb3b13))

### Bug Fixes

- mark the thread or conversation read when replying ([#144](https://github.com/todoist/comms-cli/issues/144)) ([e061f51](https://github.com/todoist/comms-cli/commit/e061f51b8244fa8e671c000abf8aca447c20d153))

## [6.0.1](https://github.com/todoist/comms-cli/compare/v6.0.0...v6.0.1) (2026-12-04)

### Bug Fixes

- **comment:** mark deleted comments instead of showing them as live ([#143](https://github.com/todoist/comms-cli/issues/143)) ([aac44da](https://github.com/todoist/comms-cli/commit/aac44dad35680e6050ef9afeec3357b1f326f5ad))

## [6.0.0](https://github.com/todoist/comms-cli/compare/v5.6.0...v6.0.0) (2026-12-03)

### ⚠ BREAKING CHANGES

- use cli-core's confirmation flow for destructive commands (#141)

### Features

- use cli-core's confirmation flow for destructive commands ([#141](https://github.com/todoist/comms-cli/issues/141)) ([92541cb](https://github.com/todoist/comms-cli/commit/92541cb45be4c768eb47554170a7c080b9b89f60))

## [5.6.0](https://github.com/todoist/comms-cli/compare/v5.5.0...v5.6.0) (2026-11-27)

### Features

- show pinned comments and messages in tdc ([#133](https://github.com/todoist/comms-cli/issues/133)) ([34af860](https://github.com/todoist/comms-cli/commit/34af8607058abc0b4a2ae8ec8d58b7a52233acb7))

## [5.5.0](https://github.com/todoist/comms-cli/compare/v5.4.0...v5.5.0) (2026-11-27)

### Features

- add tdc comment pin/unpin and tdc msg pin/unpin ([#132](https://github.com/todoist/comms-cli/issues/132)) ([62b4fae](https://github.com/todoist/comms-cli/commit/62b4faed33f295ddcc7e49abc6f1aaf19774a1bb))

## [5.4.0](https://github.com/todoist/comms-cli/compare/v5.3.3...v5.4.0) (2026-11-27)

### Features

- **thread:** add --silent to thread rename ([#131](https://github.com/todoist/comms-cli/issues/131)) ([23f40cb](https://github.com/todoist/comms-cli/commit/23f40cb4e02765a3d05767923316f3baa027770e))

## [5.3.3](https://github.com/todoist/comms-cli/compare/v5.3.2...v5.3.3) (2026-11-27)

### Bug Fixes

- **deps:** update @todoist/comms-sdk to 6.2.1 ([#134](https://github.com/todoist/comms-cli/issues/134)) ([a8fc36b](https://github.com/todoist/comms-cli/commit/a8fc36b4c6fa7dff732c07788c10c962971ba5d0))

## [5.3.2](https://github.com/todoist/comms-cli/compare/v5.3.1...v5.3.2) (2026-11-26)

### Bug Fixes

- **deps:** update @todoist/cli-core to 2.0.3 ([#130](https://github.com/todoist/comms-cli/issues/130)) ([a0dfe01](https://github.com/todoist/comms-cli/commit/a0dfe017de04c8d11f83906e6277ccbe5cae2034))

## [5.3.1](https://github.com/todoist/comms-cli/compare/v5.3.0...v5.3.1) (2026-11-25)

### Bug Fixes

- **deps:** update @todoist/cli-core to 2.0.2 ([#129](https://github.com/todoist/comms-cli/issues/129)) ([7119f68](https://github.com/todoist/comms-cli/commit/7119f68edc5a17c61b16c25c824fc655d01661b9))

## [5.3.0](https://github.com/todoist/comms-cli/compare/v5.2.0...v5.3.0) (2026-11-23)

### Features

- **auth:** sign in with the client ID metadata document the Comms backend serves ([#127](https://github.com/todoist/comms-cli/issues/127)) ([8ff8776](https://github.com/todoist/comms-cli/commit/8ff8776cc6d73227fe1ee62502654260b4c35a0f))

## [5.2.0](https://github.com/todoist/comms-cli/compare/v5.1.1...v5.2.0) (2026-11-23)

### Features

- **thread:** show closed threads and refuse replies they would reject ([#126](https://github.com/todoist/comms-cli/issues/126)) ([8a32d1b](https://github.com/todoist/comms-cli/commit/8a32d1b9fc1af3412590353cb47c845530a29650))

## [5.1.1](https://github.com/todoist/comms-cli/compare/v5.1.0...v5.1.1) (2026-11-18)

### Bug Fixes

- bump @todoist/comms-sdk to 6.0.0 ([#125](https://github.com/todoist/comms-cli/issues/125)) ([5b00d3c](https://github.com/todoist/comms-cli/commit/5b00d3c67d43329b6a95c7b30261302f29b09762))

## [5.1.0](https://github.com/todoist/comms-cli/compare/v5.0.3...v5.1.0) (2026-11-17)

### Features

- **status:** set a status with only an emoji ([#123](https://github.com/todoist/comms-cli/issues/123)) ([c8c939e](https://github.com/todoist/comms-cli/commit/c8c939e5f46547ae7d5e7b816db7c7c52f48765b))

## [5.0.3](https://github.com/todoist/comms-cli/compare/v5.0.2...v5.0.3) (2026-11-17)

### Bug Fixes

- **status:** show a status that has only an emoji ([#122](https://github.com/todoist/comms-cli/issues/122)) ([51d09f6](https://github.com/todoist/comms-cli/commit/51d09f63789239e3b6ef3dd28122d17beaa013e2))

## [5.0.2](https://github.com/todoist/comms-cli/compare/v5.0.1...v5.0.2) (2026-11-11)

### Bug Fixes

- **deps:** update @todoist/comms-sdk to 5.0.1 ([#121](https://github.com/todoist/comms-cli/issues/121)) ([964a89c](https://github.com/todoist/comms-cli/commit/964a89ced91e2c6696badc744c7c239a56023da9))

## [5.0.1](https://github.com/todoist/comms-cli/compare/v5.0.0...v5.0.1) (2026-11-11)

### Bug Fixes

- **deps:** move to @todoist/comms-sdk ([#120](https://github.com/todoist/comms-cli/issues/120)) ([ff38e57](https://github.com/todoist/comms-cli/commit/ff38e5765abdd3d1542b9ecc13620af844fc31ba))

## [5.0.0](https://github.com/todoist/comms-cli/compare/v4.1.3...v5.0.0) (2026-11-11)

### ⚠ BREAKING CHANGES

- publish as @todoist/comms-cli (#119)

### Features

- publish as @todoist/comms-cli ([#119](https://github.com/todoist/comms-cli/issues/119)) ([2b0c277](https://github.com/todoist/comms-cli/commit/2b0c277e0bc87e73f91c5a3f9911f094a4995289))

## [4.1.3](https://github.com/todoist/comms-cli/compare/v4.1.2...v4.1.3) (2026-11-11)

### Bug Fixes

- keep a Request's own headers in withUsageHeaders ([#117](https://github.com/todoist/comms-cli/issues/117)) ([d3eeac0](https://github.com/todoist/comms-cli/commit/d3eeac0253145c28b1914af33e6289f367d7b003))

## [4.1.2](https://github.com/todoist/comms-cli/compare/v4.1.1...v4.1.2) (2026-11-11)

### Bug Fixes

- **ci:** use the todoist GitHub org after the rename ([#118](https://github.com/todoist/comms-cli/issues/118)) ([700e176](https://github.com/todoist/comms-cli/commit/700e176d1a346ab9d40eff9599a071d4918f3c4d))

## [4.1.1](https://github.com/Doist/comms-cli/compare/v4.1.0...v4.1.1) (2026-11-11)

### Bug Fixes

- **deps:** update @doist/cli-core to 1.10.0 ([#115](https://github.com/Doist/comms-cli/issues/115)) ([9d8d6f6](https://github.com/Doist/comms-cli/commit/9d8d6f663c537faf0213ac7811900533988dc147))

## [4.1.0](https://github.com/Doist/comms-cli/compare/v4.0.0...v4.1.0) (2026-11-10)

### Features

- send the shared Doist CLI usage headers on every request ([#114](https://github.com/Doist/comms-cli/issues/114)) ([c09e909](https://github.com/Doist/comms-cli/commit/c09e909ddec921e2e993745bfa2ac4caca1a5ffb))

## [4.0.0](https://github.com/Doist/comms-cli/compare/v3.10.0...v4.0.0) (2026-11-07)

### ⚠ BREAKING CHANGES

- read piped input only with an explicit --stdin flag (#111)

### Features

- read piped input only with an explicit --stdin flag ([#111](https://github.com/Doist/comms-cli/issues/111)) ([e797a63](https://github.com/Doist/comms-cli/commit/e797a63e13423ff16e73ba80b1e421e99667ef0a))

## [3.10.0](https://github.com/Doist/comms-cli/compare/v3.9.1...v3.10.0) (2026-11-05)

### Features

- **search:** Find group chats by title with --type conversations ([#104](https://github.com/Doist/comms-cli/issues/104)) ([6d47024](https://github.com/Doist/comms-cli/commit/6d470240b41873383fba39659c0b74e19425a2c7))

## [3.9.1](https://github.com/Doist/comms-cli/compare/v3.9.0...v3.9.1) (2026-11-02)

### Bug Fixes

- **channel:** list every thread in the window, not just the newest 20 ([#101](https://github.com/Doist/comms-cli/issues/101)) ([5d18feb](https://github.com/Doist/comms-cli/commit/5d18feb830f8522d09317306fab8bd16fc42b1e8))
- stop treating unjoined public channels as private ([#102](https://github.com/Doist/comms-cli/issues/102)) ([f8b2719](https://github.com/Doist/comms-cli/commit/f8b271987eac85bfa89ff8d02caf0e31f75edf83))

## [3.9.0](https://github.com/Doist/comms-cli/compare/v3.8.2...v3.9.0) (2026-11-02)

### Features

- **auth:** sign in with a client ID metadata document instead of DCR ([#100](https://github.com/Doist/comms-cli/issues/100)) ([5e82293](https://github.com/Doist/comms-cli/commit/5e822932b72b1384b95a4c4332648fa1cd43ca36))

## [3.8.2](https://github.com/Doist/comms-cli/compare/v3.8.1...v3.8.2) (2026-11-02)

### Performance Improvements

- resolve member names with one getUsersByIds call ([#97](https://github.com/Doist/comms-cli/issues/97)) ([ee7c93e](https://github.com/Doist/comms-cli/commit/ee7c93e6de42cb8d344da8cf0ad68cf5c81b165a))

## [3.8.1](https://github.com/Doist/comms-cli/compare/v3.8.0...v3.8.1) (2026-10-28)

### Bug Fixes

- send explicit Status field and effect removals ([#96](https://github.com/Doist/comms-cli/issues/96)) ([63135a9](https://github.com/Doist/comms-cli/commit/63135a9c5910c94467ff201dcc4baff00afd9ae4))

## [3.8.0](https://github.com/Doist/comms-cli/compare/v3.7.1...v3.8.0) (2026-10-27)

### Features

- **status:** add --pause-activity to status set and show it ([#92](https://github.com/Doist/comms-cli/issues/92)) ([a5c1c52](https://github.com/Doist/comms-cli/commit/a5c1c52554add5c429428f1dc145aab406505e22))

## [3.7.1](https://github.com/Doist/comms-cli/compare/v3.7.0...v3.7.1) (2026-10-24)

### Bug Fixes

- **deps:** update dependency @doist/cli-core to v1.7.2 ([#95](https://github.com/Doist/comms-cli/issues/95)) ([37b77f5](https://github.com/Doist/comms-cli/commit/37b77f5482949899d74a8e98665d28d1a1e628cb)), closes [Doist/cli-core#155](https://github.com/Doist/cli-core/issues/155) [Doist/todoist-cli#577](https://github.com/Doist/todoist-cli/issues/577)

## [3.7.0](https://github.com/Doist/comms-cli/compare/v3.6.6...v3.7.0) (2026-10-21)

### Features

- attribute CLI requests and call the v1.0 API ([#88](https://github.com/Doist/comms-cli/issues/88)) ([78685f4](https://github.com/Doist/comms-cli/commit/78685f453e2fb3d431c3bb6d350dda95c36504bc))

## [3.6.6](https://github.com/Doist/comms-cli/compare/v3.6.5...v3.6.6) (2026-10-20)

### Bug Fixes

- **thread:** show how many comments a view leaves out ([#87](https://github.com/Doist/comms-cli/issues/87)) ([38ec2ec](https://github.com/Doist/comms-cli/commit/38ec2ec2bb61bf180b64b03a978e2b2d0b2ddc75))

## [3.6.5](https://github.com/Doist/comms-cli/compare/v3.6.4...v3.6.5) (2026-10-20)

### Bug Fixes

- show the current icon on the auth result pages ([#84](https://github.com/Doist/comms-cli/issues/84)) ([4800ad6](https://github.com/Doist/comms-cli/commit/4800ad63bbbc36f8a3ae68be700a79a5dd4da9fa))

## [3.6.4](https://github.com/Doist/comms-cli/compare/v3.6.3...v3.6.4) (2026-10-20)

### Bug Fixes

- allow channel thread listing with read-only tokens ([#85](https://github.com/Doist/comms-cli/issues/85)) ([0c5d928](https://github.com/Doist/comms-cli/commit/0c5d9285468a3c17bef0eb69a668ec40f9beebb4))

## [3.6.3](https://github.com/Doist/comms-cli/compare/v3.6.2...v3.6.3) (2026-10-19)

### Bug Fixes

- use the white mark in the Comms CLI icon ([#86](https://github.com/Doist/comms-cli/issues/86)) ([b662a3d](https://github.com/Doist/comms-cli/commit/b662a3d7fd13397876ac2bb56584242f113b277b))

## [3.6.2](https://github.com/Doist/comms-cli/compare/v3.6.1...v3.6.2) (2026-10-17)

### Bug Fixes

- translate 400, 429, 5xx and network failures into CliErrors ([#80](https://github.com/Doist/comms-cli/issues/80)) ([675ed61](https://github.com/Doist/comms-cli/commit/675ed612d54d5dc3a3faffd76c0490619f901839))

## [3.6.1](https://github.com/Doist/comms-cli/compare/v3.6.0...v3.6.1) (2026-10-17)

### Bug Fixes

- serve the refreshed icon at the old path ([#82](https://github.com/Doist/comms-cli/issues/82)) ([ab08038](https://github.com/Doist/comms-cli/commit/ab080384dd4ddc56f3abdf11bef138288bf2d7df))

## [3.6.0](https://github.com/Doist/comms-cli/compare/v3.5.2...v3.6.0) (2026-10-14)

### Features

- **status:** add tdc status show, set and clear ([#77](https://github.com/Doist/comms-cli/issues/77)) ([bdfcb16](https://github.com/Doist/comms-cli/commit/bdfcb169560f5892ebd320fc423ef1c6bf928f42)), closes [Doist/comms-sdk-typescript#100](https://github.com/Doist/comms-sdk-typescript/issues/100) [#78](https://github.com/Doist/comms-cli/issues/78)

## [3.5.2](https://github.com/Doist/comms-cli/compare/v3.5.1...v3.5.2) (2026-10-14)

### Bug Fixes

- redact session credentials from user --json --full output ([#78](https://github.com/Doist/comms-cli/issues/78)) ([e768abf](https://github.com/Doist/comms-cli/commit/e768abf583961c918fe4562c4da21994b7bb2377))

## [3.5.1](https://github.com/Doist/comms-cli/compare/v3.5.0...v3.5.1) (2026-10-06)

### Bug Fixes

- use correct Pi installation path ([#69](https://github.com/Doist/comms-cli/issues/69)) ([718ef8e](https://github.com/Doist/comms-cli/commit/718ef8e34088fd7354005baff05784a611503ef8))

## [3.5.0](https://github.com/Doist/comms-cli/compare/v3.4.1...v3.5.0) (2026-10-06)

### Features

- **inbox:** show unread mentions and add --mentions filter ([#60](https://github.com/Doist/comms-cli/issues/60)) ([9c6b145](https://github.com/Doist/comms-cli/commit/9c6b1453530af0806ec2f13c2d3c1d4758ef5b09))

## [3.4.1](https://github.com/Doist/comms-cli/compare/v3.4.0...v3.4.1) (2026-09-21)

### Bug Fixes

- accept digit-free opaque ids and map 404/409 to CliError ([#66](https://github.com/Doist/comms-cli/issues/66)) ([45052b3](https://github.com/Doist/comms-cli/commit/45052b3aa488caa1c2a51a856285bc81859cd391)), closes [#65](https://github.com/Doist/comms-cli/issues/65)

## [3.4.0](https://github.com/Doist/comms-cli/compare/v3.3.0...v3.4.0) (2026-09-18)

### Features

- add thread undone, conversation undone and thread mark-unread ([#64](https://github.com/Doist/comms-cli/issues/64)) ([98ae72b](https://github.com/Doist/comms-cli/commit/98ae72bb329e1784e11ec2c5a324f60c799dd1fc))

## [3.3.0](https://github.com/Doist/comms-cli/compare/v3.2.0...v3.3.0) (2026-09-16)

### Features

- **auth:** refresh an expiring OAuth token before `token view` / `status` ([#63](https://github.com/Doist/comms-cli/issues/63)) ([c1926bd](https://github.com/Doist/comms-cli/commit/c1926bda749426aff1bfca377872f195c6971d79))

## [3.2.0](https://github.com/Doist/comms-cli/compare/v3.1.0...v3.2.0) (2026-09-15)

### Features

- add --notify NONE for thread replies ([#62](https://github.com/Doist/comms-cli/issues/62)) ([9e95c8d](https://github.com/Doist/comms-cli/commit/9e95c8ddf4197d2bc04b7158d3b01da69f835e1d))

## [3.1.0](https://github.com/Doist/comms-cli/compare/v3.0.0...v3.1.0) (2026-08-28)

### Features

- adopt cli-core 1.4 capabilities ([#56](https://github.com/Doist/comms-cli/issues/56)) ([441e69c](https://github.com/Doist/comms-cli/commit/441e69c3fd465e1e052cc35999379c7c21453058))

## [3.0.0](https://github.com/Doist/comms-cli/compare/v2.0.4...v3.0.0) (2026-08-26)

### ⚠ BREAKING CHANGES

- a Comms URL whose entity ID is not a base58-encoded
  UUIDv7 is no longer recognised. Comms only issues IDs in that format, so
  this rejects malformed links rather than passing them to the API.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>

- test: pin the non-base58 id contract

Every parse case now uses a valid base58-encoded UUIDv7, so the contract
this change introduces — a well-formed path whose id is not that shape
names no entity and reads as workspace-only — could regress without a
failure. Covers the channel, thread and conversation routes.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>

### Features

- parse Comms URLs with the SDK ([#55](https://github.com/Doist/comms-cli/issues/55)) ([6fbd645](https://github.com/Doist/comms-cli/commit/6fbd645a36574e5f82ab7cb108d12d056fe3dab2))

## [2.0.4](https://github.com/Doist/comms-cli/compare/v2.0.3...v2.0.4) (2026-08-25)

### Bug Fixes

- **deps:** update @doist/comms-sdk to 2.0.2 ([#54](https://github.com/Doist/comms-cli/issues/54)) ([bc17f3d](https://github.com/Doist/comms-cli/commit/bc17f3d7fd57a7e2f990a0e4953c2fdd27a1b0a1))

## [2.0.3](https://github.com/Doist/comms-cli/compare/v2.0.2...v2.0.3) (2026-08-24)

### Bug Fixes

- upgrade Comms SDK to 2.0.1 ([#53](https://github.com/Doist/comms-cli/issues/53)) ([d4e207a](https://github.com/Doist/comms-cli/commit/d4e207a26f2cc3cb32184529e8fc8384ee0f5544))

## [2.0.2](https://github.com/Doist/comms-cli/compare/v2.0.1...v2.0.2) (2026-07-29)

### Bug Fixes

- set Comms audience to thread ([#49](https://github.com/Doist/comms-cli/issues/49)) ([42e8ccb](https://github.com/Doist/comms-cli/commit/42e8ccb333a9d420a8082a5ea16e93be86e5671e))

## [2.0.1](https://github.com/Doist/comms-cli/compare/v2.0.0...v2.0.1) (2026-07-22)

### Bug Fixes

- fail fast and explain 401s on group writes ([#45](https://github.com/Doist/comms-cli/issues/45)) ([670722e](https://github.com/Doist/comms-cli/commit/670722e38e91be8e3bedeb0c942091f34809c614))

## [2.0.0](https://github.com/Doist/comms-cli/compare/v1.9.4...v2.0.0) (2026-07-16)

### ⚠ BREAKING CHANGES

- require node >=24, test on 24 & 26, support npm >=11 (#44)

### Features

- require node >=24, test on 24 & 26, support npm >=11 ([#44](https://github.com/Doist/comms-cli/issues/44)) ([e79d5f2](https://github.com/Doist/comms-cli/commit/e79d5f27c6f0ec2c2dd4eca380ddcdb53283fb4b))

## [1.9.4](https://github.com/Doist/comms-cli/compare/v1.9.3...v1.9.4) (2026-07-14)

### Bug Fixes

- clean up spinner on Commander errors ([#41](https://github.com/Doist/comms-cli/issues/41)) ([a6abe2b](https://github.com/Doist/comms-cli/commit/a6abe2b6d9ae611d40506e462281bf5073cd1995))

## [1.9.3](https://github.com/Doist/comms-cli/compare/v1.9.2...v1.9.3) (2026-07-14)

### Bug Fixes

- forward conversation and thread date filters ([#42](https://github.com/Doist/comms-cli/issues/42)) ([f69968e](https://github.com/Doist/comms-cli/commit/f69968e5eefbbb0ddd355f54030b76a352335231))
- use opaque Comms IDs in help examples ([#40](https://github.com/Doist/comms-cli/issues/40)) ([f8ad8e4](https://github.com/Doist/comms-cli/commit/f8ad8e4a1ea1669e8924b1022321e7d4bf9e01ee))

## [1.9.2](https://github.com/Doist/comms-cli/compare/v1.9.1...v1.9.2) (2026-07-10)

### Bug Fixes

- Paginate conversation fetches to exhaustion ([#43](https://github.com/Doist/comms-cli/issues/43)) ([0e1ee31](https://github.com/Doist/comms-cli/commit/0e1ee31b9b3ea9db996eae418e78ee943a47a615))

## [1.9.1](https://github.com/Doist/comms-cli/compare/v1.9.0...v1.9.1) (2026-07-02)

### Bug Fixes

- **deps:** release comms-sdk 0.7.1 for Node 26 terminated fix ([587b17b](https://github.com/Doist/comms-cli/commit/587b17b3a2df4e2060c6452f5a9d2d6dbda12a5b)), closes [#39](https://github.com/Doist/comms-cli/issues/39)

## [1.9.0](https://github.com/Doist/comms-cli/compare/v1.8.0...v1.9.0) (2026-06-26)

### Features

- add migrate urls command ([#38](https://github.com/Doist/comms-cli/issues/38)) ([99697c0](https://github.com/Doist/comms-cli/commit/99697c007eb686d1370af4636c03a0325b26aba1))

## [1.8.0](https://github.com/Doist/comms-cli/compare/v1.7.0...v1.8.0) (2026-06-18)

### Features

- **auth:** Add auth refresh-token view command ([#36](https://github.com/Doist/comms-cli/issues/36)) ([04877b7](https://github.com/Doist/comms-cli/commit/04877b77ee64533f7e7df1fde760acfe38bedc1f))

## [1.7.0](https://github.com/Doist/comms-cli/compare/v1.6.5...v1.7.0) (2026-06-18)

### Features

- **conversation:** add conversation list command ([#35](https://github.com/Doist/comms-cli/issues/35)) ([46a000e](https://github.com/Doist/comms-cli/commit/46a000e3ab77d6bef127388987c040fc441af1a0))

## [1.6.5](https://github.com/Doist/comms-cli/compare/v1.6.4...v1.6.5) (2026-06-17)

### Bug Fixes

- **refs:** tighten inbox/saved thread URL routing ([#32](https://github.com/Doist/comms-cli/issues/32)) ([8a0090e](https://github.com/Doist/comms-cli/commit/8a0090e637072e2c0b76a95d44f4e784a496ba64))

## [1.6.4](https://github.com/Doist/comms-cli/compare/v1.6.3...v1.6.4) (2026-06-16)

### Bug Fixes

- accept inbox thread URLs ([#30](https://github.com/Doist/comms-cli/issues/30)) ([af8573e](https://github.com/Doist/comms-cli/commit/af8573ed0ae2009b57834e3a3bd6e537e7476003))

## [1.6.3](https://github.com/Doist/comms-cli/compare/v1.6.2...v1.6.3) (2026-06-15)

### Bug Fixes

- generate canonical Comms search URLs ([#26](https://github.com/Doist/comms-cli/issues/26)) ([b4bcc77](https://github.com/Doist/comms-cli/commit/b4bcc779d5285acc77145c1474421d23fb80c1c0))

## [1.6.2](https://github.com/Doist/comms-cli/compare/v1.6.1...v1.6.2) (2026-06-15)

### Bug Fixes

- **deps:** bump @doist/comms-sdk to 0.4.6 ([#25](https://github.com/Doist/comms-cli/issues/25)) ([aa86918](https://github.com/Doist/comms-cli/commit/aa8691801e3ca83c3992f25e74faecb07401656e))

## [1.6.1](https://github.com/Doist/comms-cli/compare/v1.6.0...v1.6.1) (2026-06-15)

### Bug Fixes

- **deps:** bump @doist/comms-sdk to 0.4.5 ([#24](https://github.com/Doist/comms-cli/issues/24)) ([a859976](https://github.com/Doist/comms-cli/commit/a8599769b8e105891ce22025144da4bcf2c6d07d))

## [1.6.0](https://github.com/Doist/comms-cli/compare/v1.5.0...v1.6.0) (2026-06-15)

### Features

- Add thread mark-read command ([#21](https://github.com/Doist/comms-cli/issues/21)) ([5072bdd](https://github.com/Doist/comms-cli/commit/5072bdd928ee330d22591548beb541090463a495))

## [1.5.0](https://github.com/Doist/comms-cli/compare/v1.4.0...v1.5.0) (2026-06-05)

### Features

- Add Todoist OAuth for Comms auth ([#15](https://github.com/Doist/comms-cli/issues/15)) ([cd64fa7](https://github.com/Doist/comms-cli/commit/cd64fa7ac27f53a2164deedf3a390ecf5ec32f98))

## [1.4.0](https://github.com/Doist/comms-cli/compare/v1.3.2...v1.4.0) (2026-05-31)

### Features

- **attachments:** support uploading files on replies and thread creation ([#13](https://github.com/Doist/comms-cli/issues/13)) ([44dc3b7](https://github.com/Doist/comms-cli/commit/44dc3b7c203a5fb6466ffd82ee3de13d05c5bfd4))

## [1.3.2](https://github.com/Doist/comms-cli/compare/v1.3.1...v1.3.2) (2026-05-28)

### Bug Fixes

- **refs:** resolve unjoined-but-public channels by name ([#11](https://github.com/Doist/comms-cli/issues/11)) ([0e2aefb](https://github.com/Doist/comms-cli/commit/0e2aefb4929694d75af9d9c659a523a8ea6035f4))

## [1.3.1](https://github.com/Doist/comms-cli/compare/v1.3.0...v1.3.1) (2026-05-28)

### Bug Fixes

- **users:** filter removed members from `tdc users` by default ([#10](https://github.com/Doist/comms-cli/issues/10)) ([31e185c](https://github.com/Doist/comms-cli/commit/31e185c0ac8f9e6fcbc8b97d1fd9481b8b6a33fc))

## [1.3.0](https://github.com/Doist/comms-cli/compare/v1.2.0...v1.3.0) (2026-05-28)

### Features

- require --yes on msg/comment delete and thread/conversation done ([#9](https://github.com/Doist/comms-cli/issues/9)) ([2e82d30](https://github.com/Doist/comms-cli/commit/2e82d30f2bb588ce5e96354af41dbaafafaacf99))

## [1.2.0](https://github.com/Doist/comms-cli/compare/v1.1.0...v1.2.0) (2026-05-27)

### Features

- **channel:** add delete, archive, unarchive subcommands ([#8](https://github.com/Doist/comms-cli/issues/8)) ([41acfe6](https://github.com/Doist/comms-cli/commit/41acfe6cf5022bb719b9dd4b8d406ce730926867)), closes [#246](https://github.com/Doist/comms-cli/issues/246)

## [1.1.0](https://github.com/Doist/comms-cli/compare/v1.0.0...v1.1.0) (2026-05-27)

### Features

- **channel:** channel membership control (members list/add/remove/set) ([#7](https://github.com/Doist/comms-cli/issues/7)) ([2a1e473](https://github.com/Doist/comms-cli/commit/2a1e473fb356fc44ae6bb7fb48f2465a85caad76)), closes [Doist/twist-cli#244](https://github.com/Doist/twist-cli/issues/244)

## 1.0.0 (2026-05-25)

### Features

- add channel create and update commands ([#4](https://github.com/Doist/comms-cli/issues/4)) ([f097378](https://github.com/Doist/comms-cli/commit/f097378ed4dfa3c743ec33b31665d30bb4eae60c))
- adopt cli-core DCR provider + account command attachers ([#5](https://github.com/Doist/comms-cli/issues/5)) ([4749a07](https://github.com/Doist/comms-cli/commit/4749a0707a798a5bd6c1ff2f6194553d9454ffef))
- bootstrap Comms CLI from twist-cli ([ea28735](https://github.com/Doist/comms-cli/commit/ea28735784af503e9275b2ff14b6a31d1f5f19d7))
- upgrade to @doist/comms-sdk@0.2.0 ([#2](https://github.com/Doist/comms-cli/issues/2)) ([ae4d6e1](https://github.com/Doist/comms-cli/commit/ae4d6e1de901d027dcbf8ed441597f1e36a25139))
