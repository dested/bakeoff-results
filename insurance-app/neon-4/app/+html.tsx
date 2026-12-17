import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover"
        />
        <meta name="theme-color" content="#16302B" />
        <title>Harbor &amp; Pine — Lakeside Insurance</title>
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: globalWebCss }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const globalWebCss = `
html, body, #root {
  background-color: #F6F2EA;
  color: #161D1B;
  margin: 0;
  padding: 0;
  height: 100%;
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
}
*:focus-visible {
  outline: 3px solid #B84715 !important;
  outline-offset: 2px !important;
}
`;
