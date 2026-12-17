// Entry: start the offline outbox and window.__app before the router loads,
// so a claim saved on this phone starts sending as early as possible.
import './src/lib/filmclock';
import './src/lib/boot';
import 'expo-router/entry';
