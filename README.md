# Secret-Hitler-Online
![](https://i.postimg.cc/zvnLRbqq/place-policy.gif)

A fan-made web adaptation of [Secret Hitler](https://secrethitler.com), a social deduction board game for up to 10 players by Goat, Wolf & Cabbage. You can play it with friends at [secret-hitler.online](https://secret-hitler.online)!

### The Game
In the game, players are divided into Liberals, Fascists, and one secret Hitler. The Liberals must work together (or not) to discover the secret Hitler hiding in their midst, all while the Fascists try to elevate the secret Hitler to power. Pass policies to achieve victory and unlock presidential powers to investigate your friends. 

Can you find and stop the Secret Hitler?

### How to Play: 
Go to [secret-hitler.online](https://secret-hitler.online) and open a new lobby! Use the lobby's code or the provided link to invite your friends. You can play with up to 10 players at once!

There are instructions on how to play the game provided on the website, and plenty of helpful tips are provided for first-time players. The game takes care of rules for you, making it easy to pick up and play. 

For more information, read the [official rulebook here](https://www.secrethitler.com/assets/Secret_Hitler_Rules.pdf).

## About this fork
This is a modified version of [Secret-Hitler-Online by ShrimpCryptid](https://github.com/ShrimpCryptid/Secret-Hitler-Online), shared under the same [CC BY-NC-SA 4.0](LICENSE) license. The rules, texts, art and bots are those of the original. What changed:

- **No server.** The lobby and the game run in the browser of the player who creates the lobby (`frontend/src/server`, a TypeScript port of the Java backend). The others connect to it over WebRTC; the public [PeerJS](https://peerjs.com) broker only introduces the browsers to each other. The website is static and runs on GitHub Pages.
- **Players can drop out and return.** When a phone falls asleep, the browser goes to the background or the page reloads, the player returns to their seat automatically. The game waits when the host is away. The host can let a bot play for a missing player.
- **Installable app (PWA)** that also opens offline for a game with bots.
- All player icons are available without sharing the website. Analytics were removed and fonts are bundled.

The host's browser knows all roles, so the host has to be trusted not to look for them in the developer tools.

The `backend` folder is the original Java server. This version does not use it.

## About this project
### Technical Details
The Java server is divided into the [game simulation](src/main/java/game) and the [REST API](src/main/java/server). Communication between the server and client is done via websocket and HTTP requests, using the [Javalin library](https://javalin.io/).

The [webpage](/secret-hitler-online-interface) is written in [React](https://reactjs.org/), and features animations created with CSS. Assets were either adapted from the original board game or created using [Inkscape](https://inkscape.org/).

### Creative Commons License and Credit
Secret Hitler Online is licensed under [Creative Commons BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and is adapted from the original board game released by Goat, Wolf & Cabbage (© 2016-2020). 

*(This project is not affiliated with or endorsed by Goat, Wolf & Cabbage.)*

#### What's changed from the original?
![](https://i.postimg.cc/cCNCZxw2/show-votes.gif)
- Artwork for the boards, policy deck, identity cards, party cards, and liberal/fascist icons were adapted for the website with some minor modifications (rounding corners, adding depth, shadows).
- Custom assets (made in Inkscape) were added based on the style of the original, most notably for the election tracker, policy reveal popup windows, and the player icons and tiles.
- Where possible, fonts were replaced with ones licensed under the [Open Font License](https://scripts.sil.org/cms/scripts/page.php?site_id=nrsi&id=OFL), namely [Germania One](https://fonts.google.com/specimen/Germania+One) and [Montserrat](https://fonts.google.com/specimen/Montserrat).
- The web interface, animations, and server are new additions that use the same rules from the original game.

### Report problems or suggest features on the [Issues page](https://github.com/ShrimpCryptid/Secret-Hitler-Online/issues).
