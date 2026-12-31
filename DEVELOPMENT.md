# Development setup for Secret Hitler Online

This version has no server, so the `frontend` folder is all you need:

```bash
cd frontend
npm install
npm start        # opens http://localhost:3000
npm test         # rules, bots and lobby
npm run build    # the static website, in frontend/build
```

`frontend/src/server` replaces the Java backend:

| File | Contents |
| --- | --- |
| `game.ts` | The rules of the game. |
| `cpuPlayer.ts` | The bots. |
| `lobby.ts` | Members, returning players, commands and what each player may see. |
| `connection.ts` | Connections between the browsers (WebRTC through PeerJS) and reconnecting. |
| `storage.ts` | What survives a reload of the page. |

## Publishing on GitHub Pages

The `gh-pages` branch holds the contents of `frontend/build`. In the settings of the repository, under Pages, choose to deploy from the branch `gh-pages` and the folder `/ (root)`. To publish a new version, build it and replace the contents of that branch.
