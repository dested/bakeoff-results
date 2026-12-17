/** What can happen, in the words people use, per thing insured. */
import type { PolicyId } from '../../shared/types';
import type { IconName } from '../ui/icons';

export interface Cause {
  id: string;
  /** on the button */
  label: string;
  /** the claim's short name afterwards */
  title: string;
  icon: IconName;
  /** which coverage answer to show before sending (ids from content/coverage.ts) */
  scenarioId?: string;
  /** what to photograph */
  shots: string[];
  /** what to do while waiting */
  tips: string[];
  /** nobody else is part of a cracked windshield or a hail storm: don't ask */
  skipOthers?: boolean;
}

const CAR_SHOTS = ['The damage, close up', 'The whole car', 'The road, and where it happened'];
const HOME_SHOTS = ['The damage, close up', 'The whole room or wall', 'Where it came from, if you can see'];
const BOAT_SHOTS = ['The damage, close up', 'The whole boat', 'The motor and the hull number, if you can'];

export const CAUSES: Record<PolicyId, Cause[]> = {
  auto: [
    {
      id: 'animal',
      label: 'Hit a deer or other animal',
      title: 'Hit a deer',
      icon: 'deer',
      scenarioId: 'auto-deer',
      shots: CAR_SHOTS,
      tips: ['Put your hazard lights on.', 'Stay away from the animal. It may be hurt and frightened.', 'If the car leaks, smokes or a light is broken, do not drive it. A tow is covered.'],
    },
    {
      id: 'crash',
      label: 'Crash with another vehicle',
      title: 'Crash with another vehicle',
      icon: 'crash',
      scenarioId: 'auto-other-driver-hit-me',
      shots: ['The damage on your car', 'The other car and its plate', 'The other driver’s insurance card'],
      tips: ['Put your hazard lights on and move out of traffic if you can.', 'Swap names, phone numbers and insurance with the other driver.', 'You don’t need to decide whose fault it was. Just tell us what happened.'],
    },
    {
      id: 'object',
      label: 'Hit something, or went off the road',
      title: 'Hit something or left the road',
      icon: 'alert',
      scenarioId: 'auto-rear-end',
      shots: CAR_SHOTS,
      tips: ['Put your hazard lights on.', 'If the car is in a ditch or won’t drive, leave it. A tow is covered.'],
    },
    { id: 'glass', label: 'Broken glass or windshield', title: 'Broken glass', icon: 'glass', scenarioId: 'auto-windshield', shots: ['The crack or chip, close up', 'The whole window'], tips: ['A small chip can often be fixed in your driveway. You pay nothing for glass.'], skipOthers: true },
    { id: 'weather', label: 'Hail, storm or a fallen tree', title: 'Storm damage to the car', icon: 'storm', scenarioId: 'auto-hail', shots: CAR_SHOTS, tips: ['If a window is broken, cover it to keep rain out. Keep the receipt for the cover.'], skipOthers: true },
    { id: 'theft', label: 'Stolen or broken into', title: 'Car stolen or broken into', icon: 'theft', scenarioId: 'auto-stolen', shots: ['Where the car was', 'Any broken glass or lock'], tips: ['Call the police and ask for a report number. We will need it.'] },
    { id: 'other', label: 'Something else', title: 'Something happened to the car', icon: 'question', shots: CAR_SHOTS, tips: [] },
  ],
  home: [
    {
      id: 'water',
      label: 'Water or a leak',
      title: 'Water damage at home',
      icon: 'water',
      scenarioId: 'home-burst-pipe',
      shots: HOME_SHOTS,
      tips: ['Turn the water off at the main if you can reach it safely.', 'Move what you can out of the wet. Don’t throw damaged things away yet.', 'Emergency work to stop more damage is covered. Keep the receipts.'],
    },
    { id: 'storm', label: 'Storm, wind, hail or a fallen tree', title: 'Storm damage at home', icon: 'storm', scenarioId: 'home-tree-on-house', shots: ['The damage, close up', 'The whole side of the house, or the dock', 'What fell or blew, if you can see it'], tips: ['Stay away from fallen wires.', 'Cover holes to keep rain out if it is safe. Keep the receipts.'] },
    { id: 'fire', label: 'Fire or smoke', title: 'Fire or smoke at home', icon: 'fire', scenarioId: 'home-kitchen-fire', shots: HOME_SHOTS, tips: ['Don’t go back in until the fire department says it is safe.', 'If you can’t stay at home tonight, we pay for somewhere to stay. Keep the receipts.'] },
    { id: 'theft', label: 'Break-in or theft', title: 'Break-in or theft', icon: 'theft', scenarioId: 'home-break-in', shots: ['Where they got in', 'The rooms that were disturbed'], tips: ['Call the police and ask for a report number.', 'Make a list of what is missing when you feel up to it. It doesn’t have to be tonight.'] },
    { id: 'injury', label: 'Someone was hurt at my home', title: 'Someone hurt at home', icon: 'medical', scenarioId: 'home-guest-slips', shots: ['Where it happened'], tips: ['A guest’s medical bills are covered up to $5,000, whoever was at fault.'] },
    { id: 'other', label: 'Something else', title: 'Something happened at home', icon: 'question', shots: HOME_SHOTS, tips: [] },
  ],
  boat: [
    { id: 'hit', label: 'Hit something', title: 'Boat hit something', icon: 'alert', scenarioId: 'boat-hit-rock', shots: BOAT_SHOTS, tips: ['If the boat is taking on water, get to shore or call for a tow. Towing on the water is covered.'] },
    { id: 'storm', label: 'Storm or hail', title: 'Storm damage to the boat', icon: 'hail', scenarioId: 'boat-hail', shots: BOAT_SHOTS, tips: ['Bail or pump rain water out and check the lines when it is safe.'], skipOthers: true },
    { id: 'sank', label: 'Sank or took on water', title: 'Boat took on water', icon: 'water', scenarioId: 'boat-sank-summer', shots: BOAT_SHOTS, tips: ['Don’t try to raise it yourself. Raising it is covered.', 'If fuel is in the water, tell us. Cleaning it up is covered too.'] },
    { id: 'theft', label: 'Stolen: boat, motor, trailer or gear', title: 'Boat or gear stolen', icon: 'theft', scenarioId: 'boat-motor-stolen', shots: ['Where it was kept', 'Any cut lock or chain'], tips: ['Call the police and ask for a report number.'] },
    { id: 'injury', label: 'Someone was hurt', title: 'Someone hurt on the boat', icon: 'medical', scenarioId: 'boat-tubing-injury', shots: ['Where it happened'], tips: [] },
    { id: 'other', label: 'Something else', title: 'Something happened to the boat', icon: 'question', shots: BOAT_SHOTS, tips: [] },
  ],
};

export function findCause(policyId: string | undefined, causeId: string | undefined): Cause | undefined {
  if (!policyId || !causeId) return undefined;
  return (CAUSES as Record<string, Cause[]>)[policyId]?.find((c) => c.id === causeId);
}

/**
 * Which coverage answer to show before a claim is sent. The boat's answer
 * turns on the calendar: from November 1 to April 1 it must be out of the water.
 */
export function scenarioIdFor(policyId: string | undefined, cause: Cause | undefined, whenIso: string): string | undefined {
  if (!cause) return undefined;
  if (policyId === 'boat') {
    const d = new Date(whenIso);
    const month = isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth();
    const layUp = month >= 10 || month <= 2;
    if (layUp && cause.id === 'sank') return 'boat-sank-layup';
    // On the trailer or in the water? We can't tell, so say nothing rather than guess.
    if (layUp && cause.id === 'hit') return undefined;
  }
  return cause.scenarioId;
}

/** The roads and places around the lake, for when the phone can't say where it is. */
export function placesFor(policyId: string | undefined, homeLine: string): { id: string; label: string; sub?: string }[] {
  const home = { id: 'home', label: 'At home', sub: homeLine };
  const roads = [
    { id: 'cr9', label: 'County Road 9', sub: 'The lake road, east side' },
    { id: 'lsd', label: 'Lake Shore Drive', sub: 'West side, past the public beach' },
    { id: 'h34', label: 'Highway 34', sub: 'Between town and the interstate' },
    { id: 'town', label: 'In town', sub: 'Harbor Street and around' },
  ];
  if (policyId === 'home') return [home];
  if (policyId === 'boat')
    return [
      { id: 'dock', label: 'At my dock', sub: homeLine },
      { id: 'lake', label: 'Out on Tamarack Lake' },
      { id: 'marina', label: 'Pine Point Marina' },
      { id: 'road', label: 'On the road, on the trailer' },
    ];
  return [...roads, home];
}

export const OTHERS_OPTIONS: Record<string, { key: 'otherDriver' | 'passengers' | 'witness' | 'police'; label: string; icon: IconName }[]> = {
  auto: [
    { key: 'otherDriver', label: 'Another driver or vehicle', icon: 'car' },
    { key: 'passengers', label: 'Someone riding with me', icon: 'people' },
    { key: 'witness', label: 'Someone who saw it', icon: 'eye' },
    { key: 'police', label: 'Police came, or are coming', icon: 'police' },
  ],
  home: [
    { key: 'otherDriver', label: 'A neighbor’s property too', icon: 'home' },
    { key: 'passengers', label: 'Someone was hurt', icon: 'medical' },
    { key: 'witness', label: 'A plumber or other trade has been', icon: 'wrench' },
    { key: 'police', label: 'Police or fire department came', icon: 'police' },
  ],
  boat: [
    { key: 'otherDriver', label: 'Another boat, or someone’s dock', icon: 'boat' },
    { key: 'passengers', label: 'People aboard with me', icon: 'people' },
    { key: 'witness', label: 'Someone who saw it', icon: 'eye' },
    { key: 'police', label: 'The sheriff or a warden came', icon: 'police' },
  ],
};
