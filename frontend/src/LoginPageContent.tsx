import React, { ReactElement } from "react";

const Link = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

/** Who made the game, and under which license. */
export default function LoginPageContent(): ReactElement {
  return (
    <footer className="credits">
      <p>
        Hra pro 5 až 10 hráčů podle deskovky{" "}
        <Link href="https://secrethitler.com">Secret Hitler</Link> (Goat, Wolf,
        &amp; Cabbage, © 2016-2020). Webovou verzi vytvořil{" "}
        <Link href="https://github.com/ShrimpCryptid/Secret-Hitler-Online">
          ShrimpCryptid
        </Link>{" "}
        (© 2020-2023). Tohle je její{" "}
        <Link href="https://github.com/dominikpalla/secret-hitler">
          upravená verze
        </Link>{" "}
        s novou grafikou, v češtině a bez serveru.
      </p>
      <p>
        Licence{" "}
        <Link href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.cs">
          CC BY-NC-SA 4.0
        </Link>
      </p>
    </footer>
  );
}
