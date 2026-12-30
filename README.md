# DansWii

A party console in a web page: 15 games, one shared screen, and phones as controllers.
There is nothing to build and nothing to install. These files are the whole site.

## Put it online (free)

**From a phone, the quickest way: GitHub Pages with one file**
1. Sign in at github.com and make a new **public** repository, for example `DansWii`.
2. Choose **Add file > Upload files** and pick `index.html` from the `one-file` folder. Press **Commit changes**.
3. Open **Settings > Pages**. Under **Source** choose **Deploy from a branch**, pick `main` and `/ (root)`, and press **Save**.
4. After a minute or two the page shows your address, like `https://yourname.github.io/DansWii/`.

**From a computer**
Upload everything in this folder the same way instead. It loads a little faster and is easier to change. You can also drag the folder onto Netlify Drop (app.netlify.com/drop).

The address must start with `https://`. Phones only share motion with secure pages.

## Play
1. Open the address on a TV browser, laptop or tablet and choose **Use this screen as the TV**. It shows a square code and a room code, and nothing on it can be pressed. (To play with that device's own touch, keys or gamepad, choose **Play on this device**. Phones can join that too.)
2. On each phone, scan the square code or type the five-character room code.
3. Tap **Join and turn on motion**, or use touch. In the menus the **Motion** button beside Recenter switches pointing off, and you swipe on the pad instead. Games keep using motion.
4. On a phone, choose **Just friends** or **Friends and bots**. The button on the home screen changes it later.

If every phone leaves, a TV screen pauses the game and shows its code again. To leave TV mode, press and hold the screen (or any key) for two seconds.

**One phone and a TV:** choose **One phone and a TV** and follow the three steps: connect (AirPlay, Screen Cast or Smart View, a cable, Chromecast, or the TV's own browser), turn the phone sideways, turn on motion. Next time it is one tap. Because you look at the TV and not at the phone, a thumb only has to land near a button, and the TV shows where each thumb is. A Chromecast or the TV's own browser gives the best picture, because the phone then shows only the controls.

## Make it an app
The first time someone makes a player on a phone, the site shows the exact steps for their browser. The same guide is under **Get the app** on the first screen and in Settings.
- **iPhone and iPad:** Safari's menu or Share button, then **Add to Home Screen**, then **Add**. The new app starts with the player you already made.
- **Android:** one tap where the browser offers it, or the browser menu, then **Add to Home screen** or **Install app**.
- The site keeps a copy of itself on the device (`sw.js`), so it opens with no internet. Joining from other phones still needs a connection. A new version shows on the next visit.

## Keeping a phone sideways
Turn the phone sideways and tap the lock in the top bar. It is in the pause menu and in Settings too, where **Turn it over** switches which way round it sits.

## Home screen layouts, colors and backgrounds
Press **Layout** on the home screen. **Colors** changes the buttons and the room, **Background** changes the time and place, swaps the room for a plain color, or uses a photo of yours (it stays on the device). Layouts: **Table** (models), **Grid** (every game at once), **List** (names down the side) or **Big picture** (one game fills the screen). Each device remembers its own, and one phone with a TV has its own choice.

**Friends on their own screens:** you both choose **Play on this device**. Send an invite from **Friends**, or a link from the room panel (**A friend somewhere else?**). When they tap **Join**, you are in one room, and every game shows each of you your own full picture with your own controls. Anyone can pick the next game or pause. It works over mobile data, because only button presses travel. Both devices need the same version of the site; if one is older it says so. The level maker, the map maker and shared map codes are for one person and stay on one device. Inside Claude, a friend can join only as a controller.

## Friends, photos and past games
- **Friends:** open Friends and choose **Show my code** or **Scan a friend's code**. The other person gets a request and has to accept. It can wait for them on the message relays below, locked with their code, until they next open the site. A relay may drop a waiting note, so the site sends it again if there is no answer.
- **Photos:** press the camera button on the screen, on a phone, or V on a keyboard. They are kept in **Memories**, the latest 80 on each device.
- **Past games:** **Memories** also keeps the last 120 games and the running score with each friend.
- All of this is stored in the browser. Clearing its site data deletes it, and Safari can clear it after a week of not visiting unless the site is on your Home Screen. **Settings > Back up** makes a code that carries players, friends and scores to another device. Photos are not part of it.

## Maps, stars and gear
- Every game with more than one place opens a screen with a picture of each before it starts.
- Each game finished gives 1 star in that game, a win gives 2. Stars open gear for it: cars, wheels and extras for Kart Racing and Rocket Soccer, balls, rackets, clubs, gloves, blades, blasters, shirts and outfits for the others. Change it in the garage or locker on the game's page.
- Stars from all games together open headgear, back gear, finishes and trails for your character (**Edit player > Upgrades**). In Kart Racing each car and set of wheels gives a little of one thing for a little of another, and none is the best. All other gear only changes looks.
- **Trap Builder** works differently: four animals are there from the start, and one more waits in a package on each of its 16 maps. Maps open as you reach the gate. Computer players study the course before they build, so expect thorns where you land and dart boxes that look down the lane.

## Secrets
There are hidden things in every game and on the home screen. Nothing on the site says where. What has been found is listed under **Trophies**. All of them can be done with only a phone as the controller: move the ring onto a thing and press **Choose**, move it quickly from side to side to shake something, and use the camera button in a game to take a picture of what you see.

## How phones connect
Two roads are used at once, and the faster one wins:
1. A direct line from phone to screen, introduced by the free PeerJS service.
2. A free public message relay (EMQX, HiveMQ or Mosquitto). It works on mobile data and strict networks, with more delay. Messages are scrambled with a key made from the room code.

These are free public services with no promise of staying up. To use your own, add a line above the first script in `index.html`:

    <script>window.PARLOR_RELAY=['wss://your-broker.example:8084/mqtt']</script>
    <script>window.PARLOR_ICE=[{urls:'stun:stun.l.google.com:19302'},{urls:'turn:YOUR-RELAY',username:'NAME',credential:'PASS'}]</script>

Anything in this file is public, so only use accounts made for this.

## Privacy
Players, friends, scores and settings stay in the browser that made them. No sign-up and no tracking. A room code lets anyone who has it join, so share it only with people you want in.

## Tests
With Node and Playwright: `node tests/names.js`, `node tests/snd.js` (tunes), `node tests/fx.js` (effects), `node tests/social.js` (friends, photos, history), `node tests/tvmode.js` (TV screen and bots), `node tests/onetv.js` (one phone and a TV), `node tests/app.js` and `node tests/offline.js` (the app), `node tests/finish.js` (every mode to the end), `node tests/clock.js` (every clock runs out), `node tests/leak.js` (memory), `node tests/motion.js` and `node tests/motion2.js` (movement), `node tests/looks.js` (palettes and backgrounds), `node tests/brkit.js` and `node tests/brbal.js` (special moves), `node tests/trworld.js`, `node tests/trpairs.js`, `node tests/ragcore.js 30`, `node tests/shmap.js`, `node tests/smoke.js`, `node tests/tut.js`, `node tests/skippic.js 852x393` (the Skip tutorial button), `node tests/cover.js` (buttons under other things), `node tests/holes.js` (textures), `node tests/press.js` and `node tests/fast.js` (presses the way a thumb makes them), `node tests/reach.js` (size and place of every button), `node tests/jokes.js` (jokes of the home screen; put `SAFE=1` in front for an iPhone's edges), `node tests/friendly.js` (joining, pausing, leaving and coming back with a friend), `node tests/together.js all - 12 120 0.1` (every game on two connected devices, with a slow line that loses a tenth of the messages), `node tests/twin.js all` (every game on two very different devices, compared moment by moment), `node tests/farplay.js kart race 60` (two friends over a stand-in message relay, 60 ms each way), `node tests/endings.js 9 150 0.15` (the last moment of a match reaches the friend on a slow line), `node tests/garage.js cup` (two people tapping through the garage together), `node tests/pointer.js` (the Motion button of the phone controller), `node tests/padeggs.js` (the home screen's secrets from a phone; add `1280 720 tv` for a TV), `node tests/padphoto.js` (hidden pets are in the picture), `node tests/extras.js 0,4,8` (extras on the cars), `node tests/trbots.js 0 5 2 4` (what computer players build), `node tests/cheat.js`, `node tests/placeshot.js`, `node tests/join.js`, `node tests/relay.js`, `node tests/far.js`.
