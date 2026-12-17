import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

// This file is web-only and used to configure the root HTML for every
// web page during static rendering. `headNodes`/`bodyNodes` carry the
// framework-injected CSS links and the JS bundles that hydrate the app —
// omitting them produces a static shell that never boots.
export default function Root({ children }: { children: ReactNode }) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>Harbor &amp; Pine</title>
        <meta name="description" content="Harbor &amp; Pine Mutual — claims, cards, coverage and bills for Cedar Lake families. Works with no signal." />
        <meta name="theme-color" content="#174434" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />

        <ScrollViewStyleReset />

        <style dangerouslySetInnerHTML={{ __html: globalStyles }} />

        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

const globalStyles = `
html, body {
  background-color: #F6F2E9;
  -webkit-tap-highlight-color: transparent;
  overscroll-behavior: none;
}
* {
  -webkit-font-smoothing: antialiased;
}
`;