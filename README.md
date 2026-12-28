# DansWii

A party console in a web page: 15 games, one shared screen, and phones as controllers.
There is nothing to build and nothing to install. These files are the whole site.

## Put it online (free)

**From a phone, the quickest way: GitHub Pages with one file**
1. Sign in at github.com and make a new **public** repository, for example `parlor`.
2. Choose **Add file > Upload files** and pick `index.html` from the `one-file` folder. Press **Commit changes**.
3. Open **Settings > Pages**. Under **Source** choose **Deploy from a branch**, pick `main` and `/ (root)`, and press **Save**.
4. After a minute or two the page shows your address, like `https://yourname.github.io/parlor/`.

**From a computer**
Upload everything in this folder the same way instead. It loads a little faster and is easier to change. You can also drag the folder onto Netlify Drop (app.netlify.com/drop).

The address must start with `https://`. Phones only share motion with secure pages.

## Play
1. Open the address on a TV browser, laptop or tablet and choose **Use this screen as the TV**. It shows a square code and a room code, and nothing on it can be pressed. (To play with that device's own touch, keys or gamepad, choose **Play on this device**. Phones can join that too.)
2. On each phone, scan the square code or type the five-character room code.
3. Tap **Join and turn on motion**, or use touch.
4. On a phone, choose **Just friends** or **Friends and bots**. The button on the home screen changes it later.

If every phone leaves, a TV screen pauses the game and shows its code again. To leave TV mode, press and hold the screen (or any key) for two seconds.

**One phone and a TV:** open the address on the phone in Safari or Chrome, choose **One phone and a TV**, then mirror the phone (Screen Mirroring on iPhone; Cast, Screen Cast or Smart View on Android) or use **Send it to the TV** where a Chromecast is offered.

**Friends somewhere else:** send them the link. Their phone joins over any network, mobile data included. To let them see the game, open the room panel on a computer and choose **Show my screen to far friends**.

## Friends, photos and past games
- **Friends:** open Friends and choose **Show my code** or **Scan a friend's code**. The other person gets a request and has to accept. It can wait for them on the message relays below, locked with their code, until they next open the site. A relay may drop a waiting note, so the site sends it again if there is no answer.
- **Photos:** press the camera button on the screen, on a phone, or V on a keyboard. They are kept in **Memories**, the latest 80 on each device.
- **Past games:** **Memories** also keeps the last 120 games and the running score with each friend.
- All of this is stored in the browser. Clearing its site data deletes it, and Safari can clear it after a week of not visiting unless the site is on your Home Screen. **Settings > Back up** makes a code that carries players, friends and scores to another device. Photos are not part of it.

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
With Node and Playwright: `node tests/names.js`, `node tests/snd.js` (tunes), `node tests/fx.js` (effects), `node tests/social.js` (friends, photos, history), `node tests/tvmode.js` (TV screen and bots), `node tests/brkit.js` and `node tests/brbal.js` (special moves), `node tests/trworld.js`, `node tests/trpairs.js`, `node tests/ragcore.js 30`, `node tests/shmap.js`, `node tests/smoke.js`, `node tests/tut.js`, `node tests/join.js`, `node tests/relay.js`, `node tests/far.js`.
