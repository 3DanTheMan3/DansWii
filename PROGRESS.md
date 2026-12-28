# Progress

## Built
| Part | What | State |
|---|---|---|
| 1–3 | Rooms, phone joining, players, friends, controllers, menu shelf, results, trophies, settings, Party Mix | done |
| 4–6 | Kart Racing, Bowling, Tennis | done |
| 7–9 | Death Match, Platform Brawl (fight as yourself or one of ten), Rocket Soccer | done |
| 10–12 | Co-op Puzzle (50 levels, 6 party games, level maker), Basketball, Golf | done |
| 13–15 | Sword Fighting, Boxing, Soccer | done |
| 16–18 | Trap Builder (40 pieces, 8 painted places, eight animal runners of our own plus eight pieces of luggage, map maker), Ragdoll Brawl (8 places, 5 modes), Arena Shooter (6 museums, 8 modes) | done |
| Look | A new home screen in a sunlit parlor with a model for every game, real portraits of every player, cover pictures taken inside the games, redrawn menus and phone controllers, softer shadows, reflections, real water, brick, timber and tile, and richer places in every 3D game | done |
| Extra | Tutorials before each game, one phone and a TV, joining over any network, live picture for far friends | done |

## Checked by automatic tests in a computer browser
- Every mode of every game with 1 and 8 players: 140 runs with random buttons, no errors.
- Every menu on a TV-sized screen and on a phone both ways round.
- Found and fixed on the way: the sea was missing in Harbour Crane and Ice Warehouse, long match titles ran off the screen, the D-pad could jump to the wrong game, and results buttons were hidden on small phones.
- Trap Builder: all 820 pairs of pieces side by side, nothing broke, every catch credited to its owner. No map can be crossed before pieces are added.
- Ragdoll Brawl: 3 minutes with 8 fighters after the new scenery, and 30 minutes before it: nothing broke and no body needed repair.
- Arena Shooter: every start point, area and route reachable, start areas never in view of each other, 80 computer team matches before the new scenery, 50 to 30 between the two sides (the plan asked for 500).
- Joining: two browser pages through a stand-in relay and a stand-in meeting service.
- All 15 tutorials.

## Not checked, because it needs real things
- Real phones and their motion sensors, real TVs, Chromecast, AirPlay.
- The live PeerJS service and public relays from a real mobile network.
- Frame rate and battery on real phones.

## Not built from the plan
- Moving the shared screen to another device in the middle of a session.
- Saved highlight reels.
- A vote on the home screen when two people want different games (Party Mix has one).
- Everyone bowling at the same moment on separate lanes.
- Tennis players changing ends.
- Installing as an app that works without a connection.
