# Secret Hitler

Česká webová hra se skrytými rolemi pro 5 až 10 hráčů podle deskovky [Secret Hitler](https://secrethitler.com) (Goat, Wolf, & Cabbage). Hraje se na [dominikpalla.github.io/secret-hitler](https://dominikpalla.github.io/secret-hitler/).

Jeden hráč založí lobby a pošle ostatním odkaz. Hru si můžete přidat na plochu telefonu jako aplikaci. Chybějící místa do pěti doplní boti, takže se dá hrát i sólo a bez internetu.

## Jak to funguje

- **Bez serveru.** Lobby i hra běží v prohlížeči zakladatele (`frontend/src/server`). Ostatní se k němu připojují přes WebRTC. Veřejná služba [PeerJS](https://peerjs.com) prohlížeče jen seznámí.
- **Kdo odejde, zešedne.** Ostatní to vidí hned, jak hráč dá prohlížeč do pozadí nebo zhasne telefon. Po návratu pokračuje na svém místě. Zakladatel za něj mezitím může nechat hrát bota.
- **Když odejde zakladatel, hra čeká.** Pokračuje po jeho návratu, i když stránku znovu načte.
- **Role je schovaná.** Ukáže ji tlačítko Moje role. Po odchodu ze stránky se sama skryje.

Prohlížeč zakladatele zná všechny role. Ostatní mu musí věřit, že je nehledá ve vývojářských nástrojích.

## Pravidla

Platí [oficiální pravidla](https://www.secrethitler.com/assets/Secret_Hitler_Rules.pdf) s jednou změnou: Hitler vždycky zná všechny fašisty. Při 7 a více hráčích ale fašisté nevědí, kdo je Hitler. Podle originálu je to při 7 a více hráčích naopak.

## Vývoj

```sh
cd frontend
npm install
npm start        # hra na http://localhost:3000
npm test         # testy pravidel, lobby a botů
npm run build    # web do složky build
```

Web běží na GitHub Pages z větve `gh-pages`, kde je obsah složky `build`. Složka `backend` je původní server v Javě a tahle verze ji nepoužívá.

## Autoři a licence

Tohle je upravená verze projektu [Secret-Hitler-Online](https://github.com/ShrimpCryptid/Secret-Hitler-Online) od ShrimpCryptid (© 2020-2023), který vychází z deskové hry Secret Hitler od Goat, Wolf, & Cabbage (© 2016-2020). Stejně jako originál ji šíříme pod licencí [CC BY-NC-SA 4.0](LICENSE).

Proti předloze je nová grafika, čeština, hra bez serveru, návraty do rozehrané hry, aplikace na plochu a změna pravidel popsaná výše. Písmo [Jost](https://github.com/indestructible-type/Jost) má licenci SIL OFL 1.1.

Projekt nemá nic společného s Goat, Wolf, & Cabbage a není jimi schválený.
