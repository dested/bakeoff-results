import types from '../engine/types.ts?raw';
import guide from '../../docs/TABLES.md?raw';
import music from '../../docs/MUSIC.md?raw';
import example from '../../tables/maelstrom.json?raw';

/** Everything Claude needs to make or change a table in one message: the request, the format, the guide and an example. */
export function promptFor(request: string, json?: string): string {
  const ask = request.trim() || (json ? 'Make this table better.' : 'Surprise me with a new table.');
  return [
    json ? `Change this pinball table: ${ask}` : `Design a new pinball table: ${ask}`,
    json ? 'Keep everything I did not mention. Reply with the complete new JSON in one ```json block and nothing after it. Before the block, tell me in two or three lines what changed and what to shoot for.'
      : 'Give it its own subject, layout, palette, artwork, rules and music. Reply with one complete JSON object in a single ```json block and nothing after it. Before the block, tell me in two or three lines what to shoot for.',
    'The JSON is loaded straight into a running game and checked by it, so it has to be valid, with no comments. Work out the geometry carefully: you cannot run the check tool from here, so go through the "rules of thumb" yourself before you answer.',
    json ? `# The table now\n\n\`\`\`json\n${json.trim()}\n\`\`\`` : '',
    `# The format (TypeScript)\n\n\`\`\`ts\n${types.trim()}\n\`\`\``,
    `# How to make a good one\n\n${guide.trim()}`,
    `# Music\n\n${music.trim()}`,
    json ? '' : `# A complete example, for the format only. Do not copy its layout or theme.\n\n\`\`\`json\n${example.trim()}\n\`\`\``,
  ].filter(Boolean).join('\n\n');
}
