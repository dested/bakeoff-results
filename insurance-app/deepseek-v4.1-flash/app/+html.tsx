import React from 'react';
import { ScrollViewStyleReset } from 'expo-router/html';

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <meta name="theme-color" content="#143F35" />
        <meta name="description" content="Harbor & Pine — insurance for the people around the lake." />
        <title>Harbor &amp; Pine</title>
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body { height: 100%; background: #ECE4D4; }
              body { margin: 0; overflow: hidden; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; -webkit-tap-highlight-color: transparent; }
              #root { display: flex; height: 100%; }
              * { box-sizing: border-box; }
              [role="button"], [role="tab"], [role="link"], button, a { cursor: pointer; }
              *:focus-visible { outline: 3px solid #D65338 !important; outline-offset: 3px; border-radius: 10px; }
              input, textarea { font-family: inherit; }
              ::selection { background: #F9E2D8; }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
