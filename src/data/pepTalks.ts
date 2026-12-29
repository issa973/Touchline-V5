import type { Club, PepTalkBundle, PepTalkOption } from '../types/game';

/**
 * Generates contextual pre-match pep talk options tailored to matchup expectations,
 * home/away venue, and recent squad form.
 */
export function buildPreMatchPepTalk(params: {
  userClub: Club;
  oppClub: Club;
  userHome: boolean;
  assistantRating?: number;
}): PepTalkBundle {
  const { userClub, oppClub, userHome, assistantRating = 70 } = params;
  const strDiff = userClub.strength + (userHome ? 3 : 0) - oppClub.strength;
  const recentLosses = userClub.form.slice(-3).filter((r) => r === 'L').length;
  const recentWins = userClub.form.slice(-3).filter((r) => r === 'W').length;
  const qualityMult = 0.85 + (assistantRating / 100) * 0.25;

  const isFavorite = strDiff >= 6;
  const isUnderdog = strDiff <= -6;
  const isPoorForm = recentLosses >= 2;

  const headline = isUnderdog
    ? `Dressing Room — David vs Goliath against ${oppClub.name}`
    : isFavorite
      ? `Dressing Room — Expected Win vs ${oppClub.name}`
      : isPoorForm
        ? `Dressing Room — Time to Respond vs ${oppClub.name}`
        : `Pre-Match Team Talk — ${oppClub.name}`;

  const situation = isUnderdog
    ? `Bookmakers back ${oppClub.name}. Take the weight off the players' shoulders or ignite an upset mentality.`
    : isFavorite
      ? `The stadium expects three points against ${oppClub.name}. Guard against complacency and start on the front foot.`
      : recentWins >= 2
        ? `Momentum is building (${userClub.form.slice(-3).join('-')}). Keep the belief high without letting standards slip.`
        : `A tight contest against ${oppClub.name}. Your tone before kickoff will shape tempo and composure early on.`;

  const options: PepTalkOption[] = [
    {
      id: 'pre-passionate',
      tone: 'Passionate',
      label: isUnderdog
        ? 'Nobody gives us a chance today. Go out there, fight for every inch, and shock the league!'
        : 'Leave everything on the pitch for this badge! Fast start, win every duel, make this ground roar!',
      shortHint: isUnderdog ? 'Huge pressing & comeback energy' : 'High intensity, small risk of wild tackles',
      moraleDelta: isUnderdog ? 4 : 3,
      attackMult: Number((1.09 * qualityMult).toFixed(2)),
      defenseMult: 1.02,
      pressingBoost: 12,
      staminaLift: 2,
      reactionTitle: 'Squad fired up!',
      reactionBody: isUnderdog
        ? 'The players stand up roaring — fierce determination fills the tunnel.'
        : 'Eyes lock in as the squad marches out hungry to dominate early.',
      reactionMood: 'fired-up',
    },
    {
      id: 'pre-assertive',
      tone: 'Assertive',
      label: isFavorite
        ? `I expect a ruthless, professional win today. Do not take ${oppClub.name} lightly for a second.`
        : 'Stick to the tactical plan, trust your roles, and impose our game from minute one.',
      shortHint: isFavorite ? 'Best vs weaker teams — prevents complacency' : 'Strong balanced tactical boost',
      moraleDelta: isUnderdog ? -1 : 2,
      attackMult: isUnderdog ? 1.02 : 1.08,
      defenseMult: isUnderdog ? 0.99 : 1.07,
      pressingBoost: 7,
      staminaLift: 0,
      reactionTitle: isUnderdog ? 'Some nerves in the room' : 'Focused and disciplined',
      reactionBody: isUnderdog
        ? 'A few players look slightly tense under the demanding expectation.'
        : 'Sharp nods around the circle — every player knows their job.',
      reactionMood: isUnderdog ? 'tense' : 'focused',
    },
    {
      id: 'pre-no-pressure',
      tone: 'No Pressure',
      label: 'Relax and enjoy your football. Express yourselves out there — the pressure is on them, not us.',
      shortHint: isUnderdog ? 'Huge composure & upset boost' : 'Relieves pressure during bad form',
      moraleDelta: isUnderdog || isPoorForm ? 4 : 0,
      attackMult: isUnderdog || isPoorForm ? 1.07 : 0.98,
      defenseMult: isUnderdog || isPoorForm ? 1.06 : 0.97,
      pressingBoost: 2,
      staminaLift: 1,
      reactionTitle: isUnderdog || isPoorForm ? 'Shoulders visibly drop' : 'Maybe too relaxed',
      reactionBody: isUnderdog || isPoorForm
        ? 'Fear disappears — your players look calmer and ready to play brave football.'
        : 'The favourites seem slightly too casual ahead of kickoff.',
      reactionMood: isUnderdog || isPoorForm ? 'relieved' : 'complacent',
    },
    {
      id: 'pre-calm',
      tone: 'Calm',
      label: 'Stay patient, keep our shape compact, and wait for the decisive moments. We have the quality.',
      shortHint: 'Best defensive solidity & build-up composure',
      moraleDelta: 2,
      attackMult: 1.03,
      defenseMult: 1.09,
      pressingBoost: 3,
      staminaLift: 2,
      reactionTitle: 'Calm confidence',
      reactionBody: 'Deep breaths and steady focus — ideal for clean defensive structure.',
      reactionMood: 'focused',
    },
  ];

  return { stage: 'pre-match', headline, situation, options };
}

/**
 * Generates dynamic, scoreline-aware Half-Time Pep Talks capable of triggering genuine
 * second-half comebacks OR locking in a winning lead.
 */
export function buildHalftimePepTalk(params: {
  userClub: Club;
  oppClub: Club;
  userGoals: number;
  oppGoals: number;
  assistantRating?: number;
}): PepTalkBundle {
  const { userClub, oppClub, userGoals, oppGoals, assistantRating = 70 } = params;
  const diff = userGoals - oppGoals;
  const scoreLabel = `${userClub.shortName} ${userGoals}–${oppGoals} ${oppClub.shortName}`;
  const bonusScale = 0.9 + (assistantRating / 100) * 0.2;

  if (diff <= -2) {
    return {
      stage: 'halftime',
      headline: `Half-Time Crisis · ${scoreLabel}`,
      situation: `You are ${Math.abs(diff)} goals down at the break. The right reaction here can spark a famous second-half comeback.`,
      options: [
        {
          id: 'ht-hairdryer',
          tone: 'Hairdryer',
          label: 'That first half was unacceptable! Wake up, show some pride in the shirt, and fight back right now!',
          shortHint: 'High-risk comeback shock — massive 2nd-half surge',
          moraleDelta: 2,
          attackMult: Number((1.34 * bonusScale).toFixed(2)),
          defenseMult: 1.06,
          pressingBoost: 22,
          staminaLift: 10,
          reactionTitle: 'Dressing room jolted awake!',
          reactionBody: 'Shocked silence turns into fierce determination. Expect a relentless second-half onslaught.',
          reactionMood: 'fired-up',
        },
        {
          id: 'ht-believe',
          tone: 'Inspiring',
          label: 'One early goal changes everything! I still believe in every single one of you — let’s write a comeback story.',
          shortHint: 'Strong comeback boost with calm finishing',
          moraleDelta: 5,
          attackMult: Number((1.28 * bonusScale).toFixed(2)),
          defenseMult: 1.1,
          pressingBoost: 16,
          staminaLift: 8,
          reactionTitle: 'Belief restored!',
          reactionBody: 'Heads lift immediately — the squad storms back out chasing the turnaround.',
          reactionMood: 'fired-up',
        },
        {
          id: 'ht-focus',
          tone: 'Calm',
          label: 'Stop forcing it. Reset our shape, win the midfield, and score the next goal patiently.',
          shortHint: 'Stabilizes defence & cuts sloppy errors',
          moraleDelta: 2,
          attackMult: 1.14,
          defenseMult: 1.2,
          pressingBoost: 8,
          staminaLift: 6,
          reactionTitle: 'Composed reset',
          reactionBody: 'Tactical clarity settles the nerves and stops further bleeding.',
          reactionMood: 'focused',
        },
        {
          id: 'ht-praise-bad',
          tone: 'Praise',
          label: 'Keep doing what you’re doing lads, we’re just unlucky.',
          shortHint: 'Risky while trailing badly — may deflate urgency',
          moraleDelta: -2,
          attackMult: 0.94,
          defenseMult: 0.92,
          pressingBoost: -4,
          staminaLift: 2,
          reactionTitle: 'Flat reaction',
          reactionBody: 'Players seem puzzled by the soft tone while trailing by multiple goals.',
          reactionMood: 'complacent',
        },
      ],
    };
  }

  if (diff === -1) {
    return {
      stage: 'halftime',
      headline: `Half-Time — Trailing · ${scoreLabel}`,
      situation: `Down by just one goal against ${oppClub.name}. Everything is still to play for in the second 45.`,
      options: [
        {
          id: 'ht-comeback-fire',
          tone: 'Passionate',
          label: 'We are right in this game! Up the tempo, attack the box, and turn this around in the next 45 minutes!',
          shortHint: 'Best balanced comeback push (+22% attack)',
          moraleDelta: 4,
          attackMult: Number((1.24 * bonusScale).toFixed(2)),
          defenseMult: 1.07,
          pressingBoost: 16,
          staminaLift: 8,
          reactionTitle: 'Fired up for the turnaround!',
          reactionBody: 'Your strikers nod fiercely — the team wants an immediate equalizer.',
          reactionMood: 'fired-up',
        },
        {
          id: 'ht-demand-more',
          tone: 'Assertive',
          label: 'We can be much better than this. Show me more sharpness in both boxes after the restart.',
          shortHint: 'Sharpens finishing & duels',
          moraleDelta: 2,
          attackMult: 1.18,
          defenseMult: 1.12,
          pressingBoost: 12,
          staminaLift: 5,
          reactionTitle: 'Determined response',
          reactionBody: 'The squad accepts the challenge and locks back in.',
          reactionMood: 'focused',
        },
        {
          id: 'ht-encourage',
          tone: 'No Pressure',
          label: 'No panic. We created enough already — keep playing our football and the goals will come.',
          shortHint: 'Keeps composure high & avoids cards',
          moraleDelta: 4,
          attackMult: 1.14,
          defenseMult: 1.08,
          pressingBoost: 6,
          staminaLift: 7,
          reactionTitle: 'Reassured & confident',
          reactionBody: 'Players look calm and ready to pick apart the opposition.',
          reactionMood: 'relieved',
        },
        {
          id: 'ht-hairdryer-1',
          tone: 'Hairdryer',
          label: 'Unacceptable effort so far! Sort it out immediately or changes are coming!',
          shortHint: 'Fiery gamble — big boost or tension',
          moraleDelta: 0,
          attackMult: 1.21,
          defenseMult: 0.99,
          pressingBoost: 18,
          staminaLift: 6,
          reactionTitle: 'Mixed tension',
          reactionBody: 'High adrenaline fuels runners, though a couple of players seem rattled.',
          reactionMood: 'tense',
        },
      ],
    };
  }

  if (diff === 0) {
    return {
      stage: 'halftime',
      headline: `Half-Time — All Square · ${scoreLabel}`,
      situation: `Locked level with ${oppClub.name} at the break. One sharp second-half push could steal all three points.`,
      options: [
        {
          id: 'ht-draw-push',
          tone: 'Inspiring',
          label: 'This game is there for the taking! Go out, trust each other, and go win it!',
          shortHint: 'Pushes attacking tempo to find the winner',
          moraleDelta: 3,
          attackMult: Number((1.16 * bonusScale).toFixed(2)),
          defenseMult: 1.03,
          pressingBoost: 11,
          staminaLift: 6,
          reactionTitle: 'Hungry for the winner!',
          reactionBody: 'Players head back out energized to break the deadlock.',
          reactionMood: 'fired-up',
        },
        {
          id: 'ht-draw-focus',
          tone: 'Focus',
          label: 'Stay smart, keep our defensive shape tight, and punish the first mistake they make.',
          shortHint: 'Balances discipline with counter threat',
          moraleDelta: 2,
          attackMult: 1.08,
          defenseMult: 1.14,
          pressingBoost: 5,
          staminaLift: 6,
          reactionTitle: 'Tactically dialed in',
          reactionBody: 'Solid concentration — hard to break down in the second half.',
          reactionMood: 'focused',
        },
        {
          id: 'ht-draw-demand',
          tone: 'Assertive',
          label: 'Level isn’t good enough today. Raise the intensity ten percent and take control.',
          shortHint: 'Ups pressing & midfield dominance',
          moraleDelta: 1,
          attackMult: 1.15,
          defenseMult: 1.06,
          pressingBoost: 15,
          staminaLift: 4,
          reactionTitle: 'Stepped up a gear',
          reactionBody: 'The midfield looks eager to win every second ball.',
          reactionMood: 'focused',
        },
        {
          id: 'ht-draw-calm',
          tone: 'Cautious',
          label: 'Keep the ball safe, don’t leave gaps in transition, and respect the point if needed.',
          shortHint: 'Strong defensive protection',
          moraleDelta: 1,
          attackMult: 0.99,
          defenseMult: 1.18,
          pressingBoost: 0,
          staminaLift: 8,
          reactionTitle: 'Controlled mentality',
          reactionBody: 'Players conserve legs and tighten the back line.',
          reactionMood: 'relieved',
        },
      ],
    };
  }

  // Winning at halftime (+1 or +2+)
  const bigLead = diff >= 2;
  return {
    stage: 'halftime',
    headline: bigLead ? `Half-Time — Dominant Lead · ${scoreLabel}` : `Half-Time — Leading · ${scoreLabel}`,
    situation: bigLead
      ? `Commanding ${diff}-goal cushion at the break! Keep the team ruthless and avoid switching off.`
      : `Narrow one-goal edge over ${oppClub.name}. Keep standards high to see the job through.`,
    options: [
      {
        id: 'ht-win-praise',
        tone: 'Praise',
        label: bigLead
          ? 'Superb first half — keep playing with that hunger, enjoy it, and kill this game off!'
          : 'Great half! Keep doing exactly what you’re doing, stay crisp, and bring the three points home.',
        shortHint: bigLead ? 'Maintains flow & confidence' : 'Keeps morale & rhythm soaring',
        moraleDelta: 4,
        attackMult: Number((1.11 * bonusScale).toFixed(2)),
        defenseMult: 1.08,
        pressingBoost: 6,
        staminaLift: 7,
        reactionTitle: 'Confident & buoyant!',
        reactionBody: 'Smiles across the room — the team loves the backing and stays sharp.',
        reactionMood: 'fired-up',
      },
      {
        id: 'ht-win-no-complacency',
        tone: 'Focus',
        label: 'Don’t get complacent! Treat the next 45 minutes like it’s still 0–0. Clean sheet, full focus.',
        shortHint: 'Eliminates late collapse risk',
        moraleDelta: 2,
        attackMult: 1.05,
        defenseMult: Number((1.19 * bonusScale).toFixed(2)),
        pressingBoost: 8,
        staminaLift: 6,
        reactionTitle: 'Locked in on the clean sheet',
        reactionBody: 'Defenders immediately rally around the call for discipline.',
        reactionMood: 'focused',
      },
      {
        id: 'ht-win-manage',
        tone: 'Calm',
        label: 'Smart game management from here. Keep possession, stay compact, and save your legs.',
        shortHint: 'Boosts stamina recovery & control',
        moraleDelta: 2,
        attackMult: 0.98,
        defenseMult: 1.15,
        pressingBoost: -2,
        staminaLift: 12,
        reactionTitle: 'Professional composure',
        reactionBody: 'The squad prepares to see out the match smoothly.',
        reactionMood: 'relieved',
      },
      {
        id: 'ht-win-blast',
        tone: 'Hairdryer',
        label: 'Not good enough! I want more goals right now — stop cruising!',
        shortHint: 'Risks alienating a winning dressing room',
        moraleDelta: -3,
        attackMult: 1.07,
        defenseMult: 0.91,
        pressingBoost: 14,
        staminaLift: 0,
        reactionTitle: 'Players look frustrated',
        reactionBody: 'Being shouted at while winning causes unnecessary tension.',
        reactionMood: 'tense',
      },
    ],
  };
}

export function pickAssistantPepTalk(bundle: PepTalkBundle, scoreDiff = 0): PepTalkOption {
  if (bundle.stage === 'halftime') {
    if (scoreDiff <= -2) return bundle.options.find((o) => o.id === 'ht-believe') ?? bundle.options[0];
    if (scoreDiff === -1) return bundle.options.find((o) => o.id === 'ht-comeback-fire') ?? bundle.options[0];
    if (scoreDiff === 0) return bundle.options.find((o) => o.id === 'ht-draw-push') ?? bundle.options[0];
    return bundle.options.find((o) => o.id === 'ht-win-no-complacency') ?? bundle.options[0];
  }
  return bundle.options.find((o) => o.tone === 'Assertive' || o.tone === 'Calm') ?? bundle.options[0];
}
