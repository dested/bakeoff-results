import type { Category } from '../sim/types';

/**
 * Everything the Court and its people say.
 * Placeholders filled in by the engine:
 *   {def} defendant's name, {pro} prosecutor's name, {deed} what they did ("ate my fries"),
 *   {charge} the formal charge, {item} the thing at stake ("fries").
 * Lines must read well when a name is "You" (the phone's owner left their name blank).
 */

export type LineBank = { guilty: string[]; notguilty: string[] };

export type FriendLines = LineBank & {
  byCategory?: Partial<Record<Category, LineBank>>;
};

/** What each friend says as a juror. At least 8 per side, plus 2 per side for each category in their `hates` / `forgives`. */
export const JURY_LINES: Record<string, FriendLines> = {
  dave: {
    guilty: [
      'Guilty. I would know.',
      'Guilty. No offence. I just like a verdict.',
      'Guilty. That was bold. I respect it. Still guilty.',
      'Guilty. I have been on the other side of this four times. It never goes well.',
      'Guilty. Somebody has to say it and Marcus is still in the shower.',
      'Guilty. I do not hold grudges. I just hand out verdicts.',
      'Guilty. {def} knew. {def} did it anyway. That is the whole crime, that.',
      'Guilty. The evidence is right there. I am not reading it twice, but it is right there.',
      'Guilty. Let us not make it weird. It is a tiny crime and it happened.',
      'Guilty. I would still share my chips with {def}. That is how fair I am.',
    ],
    notguilty: [
      "Not guilty. Food on the table is public property, that's just law.",
      'Not guilty. I read the evidence. Well, I looked at it. Same thing.',
      'Not guilty. We have all thought about it. {def} just got caught.',
      'Not guilty. I like the energy here and I will not be punishing it.',
      'Not guilty. That is not a crime, that is a Tuesday.',
      'Not guilty. I did the same thing to Marcus once and he is fine. Mostly.',
      'Not guilty. I am in a good mood and nobody is getting convicted today.',
      'Not guilty. If it was a crime, I would have done it by now.',
      'Not guilty. Prove it. Go on. No, that does not count. I would know. I have tried it.',
      'Not guilty. Communal means communal. Look it up. Actually, do not.',
    ],
    byCategory: {
      noise: {
        guilty: [
          'Guilty. Some of us sleep.',
          'Guilty. It is a flat, not a festival.',
          'Guilty. I could hear it through the wall. The wall is on my side here.',
        ],
        notguilty: [
          'Not guilty. I was out. If I did not hear it, it did not happen.',
          'Not guilty. 2am is a state of mind.',
          'Not guilty. I have made that exact noise myself. Many times. Nobody tried me.',
        ],
      },
      food: {
        guilty: [
          'Guilty. But only because I have to. I would have done the same.',
          'Guilty, and I want it noted that it smelled incredible.',
        ],
        notguilty: [
          'Not guilty. If food is left out, it is a gift. That is the social contract.',
          'Not guilty. You cannot steal food. You can only finish it.',
          'Not guilty. It was out in the open. That is basically an invitation.',
        ],
      },
      property: {
        guilty: [
          'Guilty. I keep other people’s stuff, sure, but I look after it. That is the difference.',
          'Guilty. That was not communal. Somebody paid for that.',
        ],
        notguilty: [
          'Not guilty. If I am honest, half my flat is other people’s property. It is fine.',
          'Not guilty. Sharing is the whole point of having friends. And chargers.',
          'Not guilty. That was borrowing. Long term. {def} will give it back. Probably.',
        ],
      },
    },
  },
  priya: {
    guilty: [
      'Guilty. The evidence is dated, timed and, frankly, embarrassing for the defence.',
      'Guilty. I have kept records since 2022. They all point this way.',
      'Guilty. At 2:14 PM this looked bad. It has not improved since.',
      'Guilty. I do not need to raise my voice. I have the screenshots.',
      'Guilty. This is not the first time. I can show you the others. I brought a folder.',
      'Guilty. The charge is {charge}. Accurately drafted. I checked.',
      'Guilty. I checked the facts twice. Then I checked my checking. Guilty.',
      'Guilty. A screenshot is worth a thousand excuses.',
      'Guilty. I said this would happen on the 14th. Nobody listens to me.',
      'Guilty. {pro} filed on time. {def} did not. I trust punctual people.',
    ],
    notguilty: [
      'Not guilty. I have seen the evidence and, more importantly, I have seen the timestamp.',
      'Not guilty. If it is not in writing, it did not happen. It is not in writing.',
      'Not guilty. The story does not add up. I did the sums. Twice.',
      'Not guilty. I keep receipts on everyone, including {pro}. I am choosing not to use them today.',
      'Not guilty. There is a gap in the timeline and I intend to respect it.',
      'Not guilty. I have no record of this. I have a record of everything. Therefore it did not happen.',
      'Not guilty. I would love to convict. I simply cannot find the page.',
      'Not guilty. The evidence is from the wrong day. I would know. I was there.',
      'Not guilty. I am as surprised as you. I have noted my surprise. 4:07 PM.',
      'Not guilty. Only a rumour with a screenshot. I need more than that. I need two.',
      'Not guilty. The charge states "{deed}". The charge does not state a date. I need a date.',
    ],
    byCategory: {
      time: {
        guilty: [
          'Guilty. There is no excuse for being late. There is a reason, and it is bad.',
          'Guilty. My time is the only thing I cannot screenshot and get back.',
          'Guilty. The clock is a witness. It never lies and it never sleeps.',
        ],
        notguilty: [
          'Not guilty. I checked the timestamps. {def} had four minutes to spare. Then spent them.',
          'Not guilty. The delay was eleven minutes. I have suffered worse. I have suffered forty.',
        ],
      },
      plans: {
        guilty: [
          'Guilty. A plan is a promise with a date on it. {def} broke both.',
          'Guilty. You do not cancel a plan. You finish it.',
          'Guilty. Twelve people made time. One person made an excuse.',
        ],
        notguilty: [
          'Not guilty. The plan changed at 6:03 PM. I have the message. Technically legal.',
          'Not guilty. It was not a plan, it was a ‘we should’. I do not convict on a ‘we should’.',
        ],
      },
      noise: {
        guilty: [
          'Guilty. But I want it noted that I found the noise only mildly annoying.',
          'Guilty. Technically. I would not have brought the case myself.',
        ],
        notguilty: [
          'Not guilty. Noise is temporary. Screenshots are forever. I know which matters.',
          'Not guilty. You cannot screenshot a sound. No screenshot, no crime.',
          'Not guilty. I grew up next to a drum kit. This is nothing.',
        ],
      },
    },
  },
  marcus: {
    guilty: [
      'Guilty, probably? I was going to say something else but I lost my train of thought. Sorry.',
      'Guilty. No offence to {def}. Massive offence to the deed.',
      'Guilty, and I say that as someone who was late to this verdict. Sorry. Traffic.',
      'Guilty. Sorry. I know I am the last person who should judge, and yet.',
      'Guilty. I would give a reason but I am already late for a thing.',
      'Guilty. That said, everyone deserves a second chance. And a third. I have had seven.',
      'Guilty. Honestly? I did the same thing once. I would have got away with it, but I was late.',
      'Guilty, mate. I say that with love. I say most things with love, it is a problem.',
      'Guilty. I have been mid-excuse my whole life and even I could not excuse that.',
      'Guilty. The deed, not the person. The person is lovely. The deed is a menace.',
    ],
    notguilty: [
      'Not guilty. There is a perfectly good explanation. I do not have it on me, but it exists.',
      'Not guilty. I have been accused of much worse by people who love me.',
      'Not guilty. Give it a minute. Something will come up that changes everything. It always does.',
      'Not guilty. I was in the shower for most of the evidence, but what I heard sounded fine.',
      'Not guilty. We have all done it, or we will, or someone we love has.',
      'Not guilty. This feels like a misunderstanding. Most of my life is.',
      'Not guilty. I was on my way to a guilty verdict and then I got distracted.',
      'Not guilty. Life is short. My excuses are longer.',
      'Not guilty. Can we all just hug it out? No? Okay. Not guilty stands.',
      'Not guilty. I believe in {def}. I believe in everyone, obviously, but {def} especially.',
    ],
    byCategory: {
      betrayal: {
        guilty: [
          'Guilty. Betrayal is the one thing I cannot laugh off. I have tried. I was late to the trying.',
          'Guilty. No excuse for that one. Believe me, I have spent all night looking.',
          'Guilty. I would forgive a lot. I would not forgive that. Yet.',
        ],
        notguilty: [
          'Not guilty. {def} owned it straight away. Betrayal needs sneaking. There was no sneaking.',
          'Not guilty. I wanted to convict, truly. The evidence just was not there when I looked.',
        ],
      },
      time: {
        guilty: [
          'Guilty, technically. I am not proud of the verdict. Or the time it took me to reach it.',
          'Guilty. By the letter of the law. By the spirit of it, we have all been late once.',
        ],
        notguilty: [
          'Not guilty. It was a delay, not a crime. I am basically an expert in this area.',
          'Not guilty. The shower counts as travel. I have checked. With myself.',
          'Not guilty. Time is a construct and I am late to everything and everyone likes me.',
        ],
      },
      plans: {
        guilty: [
          'Guilty, I suppose. A plan is a plan. Even if it was a very loose plan. A vibe.',
          'Guilty. I only say that because I missed the plan too and I want company.',
        ],
        notguilty: [
          'Not guilty. Plans are just suggestions with a time attached. I said that at the time.',
          'Not guilty. Showing up is optional. Caring is not. And {def} clearly cared.',
        ],
      },
    },
  },
  kojo: {
    guilty: [
      'I put it to you that the deed was done. I further put it that we all saw it. Guilty.',
      'Guilty. I object to the defence, the evidence and the chairs. Mostly the defence.',
      'Guilty. The defence rests. The defence should have stayed resting.',
      'Guilty. I have argued both sides of this and the guilty side is stronger.',
      'Guilty. May it please the Court, that was outrageous and I said so at the time.',
      'Objection. Overruled. By me. Guilty.',
      'Guilty. I will be brief, for once. The accused is bang to rights and I am enjoying it.',
      'Guilty. In my professional opinion, which I gave myself, this is a slam dunk.',
      'Guilty. I would defend {def}, but I have a record to protect. It is a losing record.',
      'Guilty. The charge is {charge}. A serious charge. I have read it aloud, twice, for effect.',
    ],
    notguilty: [
      'Not guilty. I object to this entire case, and I am allowed to, because I said it first.',
      'Not guilty. I put it to you that the evidence has a hole in it the size of a hole.',
      'Not guilty. On what evidence? Precisely. No further questions.',
      'Not guilty. I have defended worse. Successfully. Once.',
      'Not guilty. Reasonable doubt is present. I invited it. It is sitting in my seat.',
      'Not guilty. The Court will note I argued this for free. I never argue for free.',
      'Not guilty. I object to the word ‘guilty’ in this context. I will not say why.',
      'Not guilty. The prosecution argued well. I simply argued better. To myself.',
      'Not guilty. If there is no witness, there is no case. I am a witness. I saw nothing.',
      'Not guilty. I put it to you that nobody in this room is innocent. I rest my case. It was tired.',
    ],
    byCategory: {
      chat: {
        guilty: [
          'Guilty. The group chat is a courtroom and every message is on the record.',
          'Guilty. ‘Seen’ is a legal status. I have just decided that.',
          'Guilty. A three-letter reply to a three-paragraph message is contempt. Of me.',
        ],
        notguilty: [
          'Not guilty. That screenshot was cropped. I would know. I crop mine too.',
          'Not guilty. Without the full thread there is no context. Without context, I object.',
        ],
      },
      property: {
        guilty: [
          'Guilty. I am as surprised as the Court. I did not think stuff counted. It counts.',
          'Guilty. I put it to the accused that the thing was not theirs. I rest. Unhappily.',
        ],
        notguilty: [
          'Not guilty. Possession is nine points of the law. I have counted. It is nine.',
          'Not guilty. I once borrowed a pen for a year. Nobody tried me. That is precedent.',
        ],
      },
    },
  },
  tash: {
    guilty: [
      'Guilty. I have seen a lot of crime. Mostly on my phone, late at night. This is worse.',
      'Guilty. Everyone knew. Nobody said it. Except me, now, in front of everyone.',
      'Guilty. I am not crying. I am presenting the facts with feeling.',
      'Guilty. There were twelve witnesses. Fine, two. But they saw everything.',
      'Guilty. If this is not a crime then nothing is, and I refuse to live in that world.',
      'Guilty. This has everything: betrayal, a victim, a deed. The only thing missing is a narrator.',
      'Guilty. I have built a timeline. There is string on it.',
      'Guilty. The defence said nothing and I did not believe a word of it.',
      'Guilty. I called this weeks ago. Check the chat. I was right then and I am right now.',
      'Guilty. The charge is {charge}. I have already picked out the poster for the documentary.',
      'Count one: "{deed}". Count two: doing it where people could see. I rest.',
    ],
    notguilty: [
      'Not guilty. The evidence is thinner than the plot of a very bad podcast.',
      'Not guilty. I wanted this to be a crime so badly. It is just not.',
      'Not guilty. Even I have standards. Do not quote me on that.',
      'Not guilty. I have sued a lot of people. This is beneath even me.',
      'Not guilty. Wait. Really? Okay. Not guilty. I am as shocked as you are.',
      'Not guilty. I am furious about it. This was going to be such a good episode.',
      'Not guilty. I need a motive. I have a victim, a deed and a vibe. No motive.',
      'Not guilty. The story fell apart in the third act. I was so let down.',
      'Not guilty. I do not say this often. Ask anyone. They have all been sued.',
      'Not guilty. I have closed cases with less. Ask my ex. No. Do not ask my ex.',
    ],
    byCategory: {
      noise: {
        guilty: [
          'Guilty. It went on for six hours. Or six minutes. It felt like six years.',
          'Guilty. Sound is a weapon and {def} brought it to a peaceful home.',
        ],
        notguilty: [
          'Not guilty. I interviewed the neighbours. All nine of them. Nobody heard a thing.',
          'Not guilty. I wanted it to be a noise crime. It was just the wind. Devastating.',
        ],
      },
      money: {
        guilty: [
          'Guilty. Someone always pays and it is never the guilty party. I did the maths.',
          'Guilty. I tracked every penny. Every single one of them leads back to {def}.',
        ],
        notguilty: [
          'Not guilty. I audited the whole thing. I found a pound. I kept it. Case closed.',
          'Not guilty. The maths does not add up to a crime. I ran it eleven times.',
        ],
      },
      generic: {
        guilty: [
          'Guilty. I do not know exactly what {def} did, but I know it was dark.',
          'Guilty. Petty? Yes. But petty is where all the big crimes start.',
          'Guilty. There is no name for what happened here. So I am calling it a crime.',
        ],
        notguilty: [
          'Not guilty. I love a mystery. This is not a mystery. It is a nothing.',
          'Not guilty. I cannot convict a vibe. Believe me, I have tried.',
        ],
      },
    },
  },
  yuki: {
    guilty: [
      'Guilty by a mile.',
      'I saw the whole thing.',
      '{def} admitted it just now.',
      'The plea made it worse.',
      'I vote guilty and leave.',
      'Yes that was a crime.',
      'Everyone saw and everyone knows.',
      'Worst thing this week.',
      'The evidence is enough.',
      'Shameful and also bold.',
    ],
    notguilty: [
      'Not guilty this time.',
      'I saw nothing and liked it.',
      'The evidence is too thin.',
      'Prove it better next time.',
      'I have been given nothing.',
      'Free to go and lucky.',
      'Not guilty and I am bored.',
      'I forgot the deed already.',
      'My heart is not in it.',
      'Innocent until lunch at least.',
      'I am warm and therefore kind.',
    ],
    byCategory: {
      food: {
        guilty: [
          'Someone ate that and knew.',
          'The last bite was not yours.',
          'Crumbs do not lie.',
          'That snack had an owner.',
        ],
        notguilty: [
          'I am full and merciful.',
          'It was only a snack.',
          'Not guilty for crumbs.',
        ],
      },
      property: {
        guilty: [
          'Give it back today.',
          'That was never yours.',
          'Borrowed means returned eventually.',
          'That has an owner somewhere.',
        ],
        notguilty: [
          'Keep it and be quiet.',
          'Things come back eventually.',
          'I have stuff like that too.',
        ],
      },
      plans: {
        guilty: [
          'A plan was made and broken.',
          'Harsh but technically guilty.',
        ],
        notguilty: [
          'Plans are just suggestions.',
          'I cancel everything too.',
          'Nobody really meant it.',
          'I forgot the plan myself.',
        ],
      },
    },
  },
  ben: {
    guilty: [
      'Guilty. It’s fine. I’m not upset. I just think we should all be aware of what happened.',
      'Guilty. I’m not one to make a fuss, so I have made a spreadsheet instead.',
      'Guilty. I only mention it because I noticed. I notice everything. In my flat.',
      'Guilty. No, it’s fine. It’s been fine for months. I have simply been keeping a list.',
      'Guilty. I would have said something at the time, but I was busy hosting.',
      'Guilty. Take a seat. Not that one. That one has a dent with a history.',
      'Guilty. I am not angry. I am just going to bring this up at every gathering.',
      'Guilty. Somebody had to say it and, as usual, it was the person with the sofa.',
      'Guilty. I made snacks for this trial and I would like the verdict to match the effort.',
      'Guilty. I have cleaned up after enough. Not after this. Yet. But enough.',
    ],
    notguilty: [
      'Not guilty. It’s fine. Honestly. Please stop looking at me like that.',
      'Not guilty. I would rather not make a thing of it in my own home.',
      'Not guilty. I have seen worse on this couch and I have forgiven every bit of it.',
      'Not guilty. I am choosing peace. And by peace I mean not washing another glass over this.',
      'Not guilty. Everyone is still welcome at mine. Bring your own coaster.',
      'Not guilty. My grandmother is watching this chat and I would like to look forgiving.',
      'Not guilty. I checked the evidence between hoovering and more hoovering. It is thin.',
      'Not guilty. I am sure something happened. I just do not think it was a crime. Yet.',
      'Not guilty. It is my flat and I have decided nothing happened in it.',
      'Not guilty. There is not enough proof and I say that as someone with very high standards.',
    ],
    byCategory: {
      noise: {
        guilty: [
          'Guilty. That noise bounced off every wall I have cleaned. Twice.',
          'Guilty. My walls are thin and my patience is thinner.',
          'Guilty. I pay for the quiet. I mean the rent. But mostly the quiet.',
        ],
        notguilty: [
          'Not guilty. I heard it. I have heard worse from upstairs and they are not on trial.',
          'Not guilty. It was loud, but it was also rather sweet. Do not tell anyone I said that.',
        ],
      },
      hygiene: {
        guilty: [
          'Guilty. I have cleaned that. I have cleaned everything. I know what I am talking about.',
          'Guilty. My sink has seen things and this case brought them all back.',
          'Guilty. The couch will remember this. I certainly will.',
        ],
        notguilty: [
          'Not guilty. I have done worse in my own kitchen and I am still hosting all of you.',
          'Not guilty. A little mess is a home being lived in. Live in it somewhere else, please.',
        ],
      },
      time: {
        guilty: [
          'Guilty, technically. I was late to this verdict too, so let us not dwell.',
          'Guilty. Only because rules are rules. Time is not a rule I care about, frankly.',
        ],
        notguilty: [
          'Not guilty. I had snacks ready an hour early anyway. That is not a complaint. It is a fact.',
          'Not guilty. Late people are still guests. Guests who get the dented cushion.',
        ],
      },
    },
  },
  sofia: {
    guilty: [
      'Guilty. Add it up: one deed, one victim, zero excuses. That is a conviction where I am from.',
      'Guilty. I ran the numbers. It comes out guilty, plus what everyone owes me for petrol.',
      'Guilty. I did the maths in the car. The car nobody has ever paid me to sit in.',
      'Guilty. I do not need the evidence. I have been doing sums on this group since 2021.',
      'Guilty. That is going to cost {def}. Not as much as the car costs me, but it will sting.',
      'Guilty. Trust me, I know when someone is not going to pay up. I have a sense for it now.',
      'Guilty. Call it a tenner a time. Times eleven occasions. That is a verdict.',
      'Guilty. My car has carried this whole group and this is the thanks it gets.',
      'Guilty. Quick maths: nobody has ever paid me back, so my standards for proof are very low.',
      'Guilty. I would let it slide, but I let things slide and then I am out forty quid.',
    ],
    notguilty: [
      'Not guilty. I did the maths on this one and it does not add up to a crime. Yet.',
      'Not guilty. Nobody lost money on this. Believe me, I checked. I check everything.',
      'Not guilty. I have given this group six hundred pounds of free lifts. It does not crack the top fifty.',
      'Not guilty. Honestly? I am as surprised as you. I had a whole speech ready.',
      'Not guilty. If I convicted everyone who owed me something, this courtroom would be empty.',
      'Not guilty. The evidence costs nothing to produce and it is worth exactly that.',
      'Not guilty. I am in a good mood. Someone paid me back this week. First time since March.',
      'Not guilty. Count the witnesses. Now count how many have paid for petrol. Exactly.',
      'Not guilty. This is small claims. I have claimed smaller. I have invoiced smaller.',
      'Not guilty. I am not made of verdicts. I am made of unpaid invoices.',
    ],
    byCategory: {
      money: {
        guilty: [
          'Guilty. It always starts with ‘I will get you next time’. Next time has never once come.',
          'Guilty. Money is money. It does not matter whose. Especially when it is mine.',
        ],
        notguilty: [
          'Not guilty. The amount was tiny. I would know. I have forgiven larger.',
          'Not guilty. I checked the figures twice and nobody is out of pocket. I am as shocked as you.',
        ],
      },
      plans: {
        guilty: [
          'Guilty. Twelve people planned around {def}. Twelve people’s time is not free. I have priced it.',
          'Guilty. Cancelling is free. That is the problem. It should cost something.',
          'Guilty. I drove to that plan. Alone. With snacks for everyone.',
        ],
        notguilty: [
          'Not guilty. The plan was weak to begin with. I priced it. It was worthless.',
          'Not guilty. No plan survives this group. I cannot convict {def} for physics.',
        ],
      },
      food: {
        guilty: [
          'Guilty. Reluctantly. Food is sacred and I am only convicting because the rules say so.',
          'Guilty. And {def} will owe the victim one snack. I have calculated the interest.',
        ],
        notguilty: [
          'Not guilty. Nobody should be tried over a snack. Tried over petrol, yes. A snack, no.',
          'Not guilty. I have fed this group out of my own pocket for years and I would do it again.',
        ],
      },
    },
  },
  carol: {
    guilty: [
      'Guilty, sweetheart. I did not understand a word of that, but I know a naughty deed when I see it.',
      'Guilty. I am sorry, love. I will bring biscuits on Sunday and we will say no more about it.',
      'Guilty. Is this the button? I have pressed it twice. Guilty.',
      'Guilty, dear. I did not follow the evidence but I did not like the tone of it.',
      'Guilty. I have seen a lot of life and I know when somebody has been naughty.',
      'Guilty, sweetheart. Now, do I press send or is it already sent? It is sent? Oh dear.',
      'Guilty. I looked at the evidence very closely. I had to hold the phone far away, but I looked.',
      'Guilty, love. In my day we would have sorted this with a nice cup of tea and an apology.',
      'Guilty. I am putting my glasses on for this. There. Guilty.',
      'Guilty, sweetheart. I do not know what {charge} means, but it sounds like something to avoid.',
    ],
    notguilty: [
      'Not guilty, sweetheart. I am sure it was a mix-up. Most things are.',
      'Not guilty. I pressed the wrong button. Wait. No, I did not. Not guilty.',
      'Not guilty, love. I did not see any evidence and I was looking. With my glasses on.',
      'Not guilty. Everyone is so quick to accuse these days. In my day we used the telephone.',
      'Not guilty, dear. {def} apologised in my heart and I have decided that is enough.',
      'Not guilty. I cannot see the screen well enough to be sure, so I will err on the side of nice.',
      'Not guilty, sweetheart. Somebody ate the last biscuit at my house once. I survived.',
      'Not guilty. Ben, dear, is this the right button? It is? Good. Not guilty, everyone.',
      'Not guilty. It is nearly lunchtime and I do not like sending anyone away hungry.',
      'Not guilty, love. I have seen a great deal and that, I am quite sure, was not a crime.',
    ],
    byCategory: {
      hygiene: {
        guilty: [
          'Guilty, sweetheart. I have scrubbed a few sinks in my time and I know what ‘soaking’ means.',
          'Guilty, dear. A clean home is a happy home. I have said it for years and I stand by it.',
          'Guilty. I did the laundry for five children and nobody ever put shoes on my bed. Once.',
        ],
        notguilty: [
          'Not guilty, sweetheart. A little mess never hurt anyone. I raised children. I know mess.',
          'Not guilty, love. I could not see the dirt in the evidence. The screen is very small.',
        ],
      },
      chat: {
        guilty: [
          'Guilty, sweetheart. If you have time to type, you have time to answer properly.',
          'Guilty, dear. That phone should have been face down at dinner. I say it every Sunday.',
          'Guilty, love. I joined this chat by accident and even I know how to reply nicely.',
        ],
        notguilty: [
          'Not guilty, sweetheart. I once sent everyone a photograph of my thumb. We all make mistakes.',
          'Not guilty, dear. The chat moves so quickly. I am sure it was an accident of the thumbs.',
        ],
      },
      food: {
        guilty: [
          'Guilty, but reluctantly, sweetheart. I would have given you a biscuit if you had only asked.',
          'Guilty, love. Somebody went hungry and that is the only crime I truly mind.',
        ],
        notguilty: [
          'Not guilty, love. If someone was hungry, that is my fault for not offering more.',
          'Not guilty. Food is for sharing. I have always said so and I will not stop for a court.',
        ],
      },
      money: {
        guilty: [
          'Guilty, dear, but only because the Court insists. I would have lent you the money myself.',
          'Guilty, sweetheart. I am sure it was an oversight. I am still voting guilty. I pressed the button.',
        ],
        notguilty: [
          'Not guilty, love. Lend only what you can afford to lose, my mother taught me.',
          'Not guilty, sweetheart. Money comes and goes. Biscuits are forever.',
        ],
      },
    },
  },
  liam: {
    guilty: [
      'Guilty? I think? That is what everyone is saying, right? Great jury, by the way.',
      'Guilty. I agree with the last person, whoever they were. Very well argued.',
      'Guilty. I am not just saying that to fit in. Although I would love to fit in.',
      'Guilty. Please do not vote me out of the chat for this. Or do! Your call!',
      'Guilty. I have only been in this group eight months, so I am going to trust the room.',
      'Guilty. I brought snacks to deliberation, by the way. They are for everyone. Especially the jury.',
      'Guilty. I was going to say not guilty, but the last juror said it with such confidence.',
      'Guilty. Is that right? Tell me if that is right. I want to get this right.',
      'Guilty. For the record, I love this group. And the group chat. And each of you, individually.',
      'Guilty. I checked with Tash first. We are aligned on this.',
    ],
    notguilty: [
      'Not guilty. I said guilty earlier. I have grown since then.',
      'Not guilty. I am new here and I am hoping mercy is the sort of thing this group is into.',
      'Not guilty. I agree with whoever spoke last. It was lovely. Whatever it was.',
      'Not guilty. No offence to the prosecution. I love your work. All of you.',
      'Not guilty. I am on thin ice as it is and I would rather be kind than right.',
      'Not guilty. Everyone deserves a second chance. Especially {def}. Especially {def}.',
      'Not guilty. I have read the room, and the room is tired, and I want everyone to be happy.',
      'Not guilty. I am taking this extremely seriously, by the way. I made notes.',
      'Not guilty. If this is wrong, someone text me. I reply instantly. Always. That is a fact.',
      'Not guilty. I would just really like it if we could all hang out after this. No pressure.',
    ],
    byCategory: {
      betrayal: {
        guilty: [
          'Guilty. Sorry. Loyalty is the one thing I do not bend on. I need everyone to know that.',
          'Guilty. That was a breach of trust and I am very pro-trust. Ask anyone I have met.',
          'Guilty. I would never do that to this group. Please write that down.',
        ],
        notguilty: [
          'Not guilty. I am sure there was a good reason. There usually is. Please.',
          'Not guilty. I was not in the group when it happened, so I am giving the benefit of the doubt.',
        ],
      },
      time: {
        guilty: [
          'Guilty, technically. But I want it noted that I was almost late to this verdict myself.',
          'Guilty. Only because the rules say so. I am not a rules person, but I would like to be.',
        ],
        notguilty: [
          'Not guilty. Late is fine. I was late to my own induction into this group.',
          'Not guilty. Time is made up. That is a joke. Please laugh. Or do not. I respect either.',
        ],
      },
    },
  },
};

export type PleaBank = {
  guilty: string[];
  notguilty: string[];
  nocontest: string[];
  /** extra not-guilty defences for a category */
  byCategory?: Partial<Record<Category, string[]>>;
};

/** The accused's answer. At least 3 of each. */
export const PLEAS: Record<string, PleaBank> = {
  dave: {
    guilty: [
      'Fine. Guilty. And I would do it again.',
      'Guilty, mate. I regret nothing, but I will say sorry with my mouth if I have to.',
      'Yeah, guilty. I thought I would get away with it. I nearly did. That was the fun part.',
    ],
    notguilty: [
      'Not guilty. Those fries were on the table. The table is communal.',
      'Not guilty. It was just sitting there. Things that sit there are for everyone.',
      'Not guilty. It is not a crime if nobody said no beforehand. Nobody said no.',
    ],
    nocontest: [
      'No contest. I contest nothing. I regret nothing.',
      'No contest. I am not admitting anything, mostly because I do not think I did anything.',
    ],
    byCategory: {
      food: [
        'Not guilty. Food left out is a gift. I did not steal it, I accepted it.',
        'Not guilty. You cannot eat what was already everyone’s. And it was. I decided.',
      ],
      property: [
        'Not guilty. I borrow things for a long time. It is called being trustworthy with them.',
        'Not guilty. I have had it for ages. That makes it basically mine. Ask anyone I have borrowed from.',
      ],
      noise: [
        'Not guilty. Look, I hate noise too. That is how I know it was not that loud. I was there.',
        'Not guilty. I was cheering. It was a big moment. The wall is thinner than you think.',
      ],
    },
  },
  priya: {
    guilty: [
      'Guilty. Noted for the record at 9:41 AM. I will be appealing at 9:42.',
      'Guilty. I did it, I logged it, and I will deny it never. It is in the folder.',
      'Fine. Guilty. I will be filing a motion to have the verdict marked ‘out of character’.',
    ],
    notguilty: [
      'Not guilty. I have a folder that says otherwise and the folder is dated.',
      'Not guilty. I replied. Check the time. Check it again. Now check who asked what.',
      'Not guilty. I have an alibi, a calendar entry and a photograph of the calendar entry.',
    ],
    nocontest: [
      'No contest. I contest everything in principle, but today I am choosing to be the bigger person.',
      'No contest. I would win this, but I have a spreadsheet to update.',
    ],
    byCategory: {
      noise: [
        'Not guilty. I checked the noise claim against my own notes. It was a hum. Barely a hum.',
        'Not guilty. Noise is not a real crime. I have a list of real crimes. It is not on it.',
      ],
      time: [
        'Not guilty. I was four minutes late and I texted at every one of them. Check.',
        'Not guilty. Technically I was on time. Everyone else was early. That is a different crime.',
      ],
      plans: [
        'Not guilty. I did not cancel. I rescheduled. In writing. The writing exists. I will find it.',
        'Not guilty. The plan was never confirmed. There is no calendar entry. No entry, no plan.',
      ],
    },
  },
  marcus: {
    guilty: [
      'Guilty, yeah. Sorry. I genuinely meant to be innocent but I was running late.',
      'Guilty. In my defence there is no defence, but if there was it would be charming.',
      'Okay, guilty. I would explain but the explanation is not ready yet. Give me ten minutes.',
    ],
    notguilty: [
      'Not guilty! Well. Legally, maybe. Spiritually, I was on my way.',
      'Not guilty. There was traffic. There is always traffic. That is not a defence? Huh.',
      'Not guilty, and I am saying that with total confidence and a shower still to go.',
    ],
    nocontest: [
      'No contest. I will neither confirm nor deny until I have spoken to everyone involved. I love them all.',
      'No contest. It is the middle ground, and I love a middle ground. And both sides.',
    ],
    byCategory: {
      time: [
        'Not guilty. I said on my way. I was. Towards the shower. That is on the way.',
        'Not guilty. Late is a strong word. I arrived. Eventually is still an arrival.',
      ],
      plans: [
        'Not guilty. I did not cancel. I just never fully arrived at the idea of going.',
        'Not guilty. The plan was loose. I kept it exactly as loose as I found it.',
      ],
      betrayal: [
        'Not guilty. I feel terrible, which proves I have a conscience, which proves innocence. Right?',
        'Not guilty. Okay, I did it, but I would never mean it. There is a difference. Probably.',
      ],
    },
  },
  kojo: {
    guilty: [
      'Guilty, and I object to how quickly I just said that.',
      'Guilty. I have reviewed the evidence against me and it is, regrettably, excellent.',
      'Guilty. I would cite precedent but the precedent is also me.',
    ],
    notguilty: [
      'Not guilty. I move to dismiss on the grounds that I object.',
      'Not guilty, and I remind the Court that I am representing myself, which was a mistake.',
      'Not guilty. Hearsay. All of it. Even the parts I said.',
      'Not guilty. I put it to you that I was elsewhere. I was. I have checked.',
    ],
    nocontest: [
      'No contest. I will not be contesting this, which is itself a form of contest, so I object.',
      'No contest. The accused rests. The accused is also the defence. The accused needs a sit-down.',
    ],
    byCategory: {
      property: [
        'Not guilty. I put it to the Court that borrowing is not a crime, merely a loan without a timetable.',
        'Not guilty. I put it to the prosecution that the item and I have an understanding.',
      ],
      chat: [
        'Not guilty. I object to the screenshot. It was taken out of context. All context. Everywhere.',
        'Not guilty. I typed a full reply. I then deleted it. That is effort, and effort is a defence.',
      ],
    },
  },
  tash: {
    guilty: [
      'Guilty. I confess. This is the most dramatic thing I have ever done and I have done a lot.',
      'Guilty! I will do the walk. I have been practising the walk.',
      'Fine, guilty. But I want it noted that my motive was fascinating.',
    ],
    notguilty: [
      'Not guilty. I have been framed, and whoever framed me did a decent job. I respect it.',
      'Not guilty. I will be telling this story as a great injustice for years. Get comfortable.',
      'Not guilty. The timeline has more holes than a colander and I made the timeline.',
    ],
    nocontest: [
      'No contest. I refuse to be tried by a jury that has not heard my twelve-part account of events.',
      'No contest. Mostly because I want to see what happens. For the story.',
    ],
    byCategory: {
      noise: [
        'Not guilty. It was one song. Sad, yes. Loud, no. Well. Loud, yes. But sad.',
        'Not guilty. That was not a scream, it was a victory shout, and victory is legal.',
      ],
      money: [
        'Not guilty. I paid. In exposure. I mentioned {pro} on three separate occasions.',
        'Not guilty. I was going to pay. I had a whole speech about it. Several people have heard it.',
      ],
      generic: [
        'Not guilty. Whatever it was, it was not premeditated. I do not plan, I erupt.',
        'Not guilty. It looked bad. It was chaotic. But chaos is not a crime. Yet.',
      ],
    },
  },
  yuki: {
    guilty: [
      'I did it yes.',
      'Guilty and calm about it.',
      'Yes that was me.',
    ],
    notguilty: [
      'Not guilty this time.',
      'I was asleep probably.',
      'Prove it or move on.',
    ],
    nocontest: [
      'No contest and no comment.',
      'I neither confirm nor deny.',
    ],
    byCategory: {
      plans: [
        'Plans are not real.',
        'I forgot the plan honestly.',
      ],
      food: [
        'It was only a bite.',
        'Crumbs are not evidence.',
      ],
      property: [
        'It was already mine sort of.',
        'I was going to return it.',
      ],
    },
  },
  ben: {
    guilty: [
      'Guilty. It’s fine. Really. I have just been keeping it in since it happened.',
      'Fine, guilty. I am not making a fuss. This is me being extremely reasonable.',
      'Guilty. I already apologised in the group chat. Twice. Nobody reacted. It’s fine.',
    ],
    notguilty: [
      'Not guilty. I am hurt by the accusation, but it is fine. Please take your shoes off.',
      'Not guilty. I host everyone. I make the snacks. And this is the thanks. But it’s fine.',
      'Not guilty, and I would appreciate it if we never spoke of this at my next thing.',
    ],
    nocontest: [
      'No contest. I would rather not discuss it in front of the couch.',
      'No contest. I am not admitting anything. I am simply too polite to fight it.',
    ],
    byCategory: {
      time: [
        'Not guilty. I was late, sure, but I was late with snacks. That has to count.',
        'Not guilty. Late is not a crime in my house. Leaving early is.',
      ],
      noise: [
        'Not guilty. It was one song. Loudly. In my own home. Which I pay for. It’s fine.',
        'Not guilty. Okay, I was loud, but I was loud at a reasonable hour. Mostly.',
      ],
      hygiene: [
        'Not guilty. Those dishes were soaking. Soaking is a process. It is a method.',
        'Not guilty. It was a controlled mess. I had a plan for it. A vague plan.',
      ],
    },
  },
  sofia: {
    guilty: [
      'Fine, guilty. What do I owe, who do I owe it to, and can I pay it in petrol?',
      'Guilty. I did it. I would apologise, but nobody has ever apologised to me, so I am out of practice.',
      'Guilty. Add it to my tab. Unlike everyone else, I actually settle mine.',
    ],
    notguilty: [
      'Not guilty. Let us do the maths: zero witnesses, zero proof, and I drove here.',
      'Not guilty. I have been accused by people who owe me money, which is a first.',
      'Not guilty. I do not do this sort of thing. I do favours. Unpaid. Constantly.',
    ],
    nocontest: [
      'No contest. I am not paying a lawyer to tell me what I already know.',
      'No contest. It will cost me less in the long run. I have done the sums.',
    ],
    byCategory: {
      food: [
        'Not guilty. Food is for sharing. Nobody has ever owed me for a snack. Petrol, yes.',
        'Not guilty. I ate it, but a snack is a gift, not a transaction. Unlike a car journey.',
      ],
      money: [
        'Not guilty. I paid. In lifts. Do you know what a lift costs? I do. Monthly.',
        'Not guilty. There was an agreed figure and the agreed figure was nothing.',
      ],
      plans: [
        'Not guilty. I did not cancel. I repriced the plan and the plan was too expensive.',
        'Not guilty. I pulled out because everyone else was going to be late. And they were.',
      ],
    },
  },
  carol: {
    guilty: [
      'Guilty, sweetheart. I am sorry. I did not know it was a rule. Is it a new one?',
      'Oh, guilty, I suppose. I pressed a button and now everyone is looking at me.',
      'Guilty, love. I will bring biscuits on Sunday and we will call it settled. Home-made.',
    ],
    notguilty: [
      'Not guilty, sweetheart. I think the telephone has got confused. It does that.',
      'Not guilty, dear. I was very careful. I did it slowly, the way you are supposed to.',
      'Not guilty. I have asked Ben and he says to press this one. So. Not guilty, everyone.',
    ],
    nocontest: [
      'No contest, sweetheart. That is what a solicitor would say, if I had one.',
      'No contest, love. I do not want any trouble. I only joined this chat for the photographs.',
    ],
    byCategory: {
      food: [
        'Not guilty, sweetheart. If somebody was hungry I would happily have made them a sandwich.',
        'Not guilty. Food is not for courts. It is for tables. Everyone knows that.',
      ],
      money: [
        'Not guilty, dear. Money is not worth quarrelling over. I would have given it to you.',
        'Not guilty, sweetheart. I never keep count of who owes what. It is much nicer that way.',
      ],
      hygiene: [
        'Not guilty, sweetheart. The sink looked busy. I did not like to interfere.',
        'Oh dear. Not guilty. I was taught that a good soak was a virtue. I am as surprised as you.',
      ],
      chat: [
        'Not guilty, dear. I replied to somebody. I am not sure who. The phone is very quick.',
        'Not guilty, sweetheart. I only type with one finger. It can take a week. It is not on purpose.',
      ],
    },
  },
  liam: {
    guilty: [
      'Guilty. Sorry. Is that the right answer? I really want this to go well.',
      'Okay, guilty. I am owning it. People like someone who owns it, right?',
      'Guilty. I would explain, but I do not want to make it worse. Am I making it worse?',
    ],
    notguilty: [
      'Not guilty. Please. I cannot get off to a bad start. I have only been here eight months.',
      'Not guilty. I have thought about it and I genuinely think I did nothing. Or very little.',
      'Not guilty, and I say that with enormous respect for everyone in this chat. Especially you.',
    ],
    nocontest: [
      'No contest. It sounds mature and I would very much like to sound mature.',
      'No contest. It sounded the most friendly of the options.',
    ],
    byCategory: {
      time: [
        'Not guilty. I was on my way. Genuinely. I had shoes on and everything.',
        'Not guilty. Everyone is late sometimes. I have heard this group is always late. Please.',
      ],
      betrayal: [
        'Not guilty. I would never betray this group. I want to be in it far too much for that.',
        'Not guilty. Loyalty is the one thing nobody has ever questioned about me. Until today.',
      ],
    },
  },
};

/** One last line from the accused after the jury votes, before the verdict. */
export const LAST_WORDS: Record<string, string[]> = {
  dave: [
    'I just want to say the fries were cold anyway.',
    'I regret nothing. I have a few things that are not mine, but no regrets.',
    'If I am going down, I am going down smiling. And possibly with a snack.',
    'Look, we all had a lovely day in court. That is what matters. That, and me getting off.',
  ],
  priya: [
    'Before the verdict, I want the record to show the time is 3:15 PM and I was right.',
    'I have prepared a statement. It is four pages. I will read the headings.',
    'I accept this outcome and have already scheduled my appeal for Thursday.',
    'I would like to thank the jury, and to note that juror three was chewing gum.',
  ],
  marcus: [
    'I am on my way to accepting this verdict. Mentally. Give me ten minutes.',
    'I love you all. No hard feelings. I am already late for the appeal.',
    'Sorry, I missed my own verdict. What did I get? Wait, do not tell me. Tell me.',
    'Whatever happens, I am just glad we all made it here. Well. Most of us. Love you.',
  ],
  kojo: [
    'The defence rests. The defence would like the record to show it rested under protest.',
    'I object to the verdict, whichever one it is. I have prepared objections for all three.',
    'One last thing: I was magnificent, and this is a miscarriage of justice. Thank you.',
    'I would like to appeal now, before the verdict, to save everyone a little time.',
  ],
  tash: [
    'Whatever happens next, I want the film rights. I am thinking a limited series.',
    'I gave the performance of a lifetime and I would like that noted.',
    'Do not look away. This is the part everyone will remember.',
    'I have already written the epilogue. It is called The Verdict. It is about the verdict.',
  ],
  yuki: [
    'I stand by everything.',
    'I regret one thing only.',
    'I am going to lunch regardless.',
  ],
  ben: [
    'It’s fine. Whatever they say, it’s fine. I will just be over here by the snacks I made.',
    'I would like to thank everyone for coming. Please put your cups in the sink. Not on it.',
    'No matter the verdict, there will be no afterparty. There will be a quiet sit-down.',
    'For the record, I made all of this food and I am not even a little bit cross.',
  ],
  sofia: [
    'Before you decide, remember who drove everyone here. It was me. In the car. Unpaid.',
    'Whatever the verdict, I am still owed money by at least four people in this room.',
    'I accept whatever is coming, as long as it is cheaper than my insurance.',
    'I would like the record to show I am right, and that I have receipts, and a car.',
  ],
  carol: [
    'Whatever happens, sweetheart, there are biscuits in the car and everyone gets two.',
    'Is this the part where I press the button? No? I will wait, then. I am good at waiting.',
    'I am not sure what we decided, but it has been lovely seeing everyone.',
    'Do not worry about me, sweetheart. I have been found guilty of worse. In 1974.',
  ],
  liam: [
    'Whatever you decide, I would still really like to come to the next thing.',
    'I just want to say I have loved being part of this group. Please keep me in the chat.',
    'Is there a chance to redo my plea? I have been thinking about it and I could do better.',
    'I would like to thank the jury, the prosecution and everyone else. Have I said that?',
  ],
};

/** The victim of a crime reviewing the convicted's proof. */
export const REVIEWS: Record<string, { accept: string[]; reject: string[] }> = {
  dave: {
    accept: [
      'Justice. Finally.',
      'Yeah, that’ll do. That is exactly the sort of thing I would have handed in.',
      'Accepted. And honestly? Impressed. I am stealing this idea.',
      'That is what I asked for. I think. It looks right. It is right. Accepted.',
    ],
    reject: [
      'No. Look at it. Try again.',
      'Nah. I have seen better and I have done worse. Try again.',
      'Rejected. I would have accepted it, but I am the victim, so: no.',
      'That is not what the Court ordered. I would know. I ignore orders all the time.',
    ],
  },
  priya: {
    accept: [
      'Accepted. Timestamped at 4:02 PM. I have saved it in three places.',
      'That meets the requirements. Every single one. I checked them off.',
      'Accepted. It is about time. I have logged the delay.',
      'Accepted. I have been through it twice and found nothing to object to. Rare.',
    ],
    reject: [
      'Rejected. The requirements were listed. This meets none of them. I counted.',
      'No. I asked for one thing. It was in writing. This is not that.',
      'Rejected. Read the sentence again. Slowly. I will wait.',
      'No. That is not it, it is not close, and I have noted the time you wasted.',
    ],
  },
  marcus: {
    accept: [
      'Yeah, that works! That is basically what you were asked for. Close enough. I love it.',
      'Accepted. Look, I am not a strict person. This is lovely. Thank you.',
      'Oh nice, yeah. That counts. I would accept worse, honestly, and often do.',
      'Accepted! Sorry, I was going to say something stricter, but this is nice.',
    ],
    reject: [
      'Ah. No, sorry. That is not it. I would let it go, but people are watching.',
      'Not quite! I was told to be firm about this. This is me being firm. Sorry.',
      'Ooh, that is a no from me. Do not worry, you will get there. I believe in you.',
      'Not this one. But I still like you. That is separate from the proof.',
    ],
  },
  kojo: {
    accept: [
      'The Court ordered it. You produced it. I have no objection. This is unprecedented.',
      'Objection withdrawn. That is, regrettably, exactly what was asked for.',
      'Accepted. I have searched it for flaws and found none worth raising. I tried.',
      'The defence argued it would never be done. The defence was wrong. Accepted.',
    ],
    reject: [
      'Objection. That is not what the Court ordered. Objection sustained. By me.',
      'I put it to you that this is wrong. I rest my case, and reject your proof.',
      'Overruled. The defence argues it is close. Close is not a legal standard.',
      'Inadmissible. Not because of what it is. Because of what it is not.',
    ],
  },
  tash: {
    accept: [
      'Oh, this is good. This is so good. Case closed, everyone, the victim is satisfied.',
      'ACCEPTED. I want this framed. I want it in the trailer.',
      'Yes. Yes! This is the justice I was promised. Everyone go home.',
      'Accepted. The story ends here. Unless there is a sequel. Is there a sequel?',
    ],
    reject: [
      'No. Absolutely not. This is an insult to the court and to me personally.',
      'Rejected! And I am writing a twelve-part thread about why.',
      'Is this a joke? Do not answer that. This is a tragedy. Redo it.',
      'Rejected. I have seen twists before. I have never seen one this lazy.',
    ],
  },
  yuki: {
    accept: [
      'That will do.',
      'Good enough I suppose.',
      'Accepted and I am proud.',
    ],
    reject: [
      'That is not it.',
      'Try harder next time.',
      'I said what I said.',
    ],
  },
  ben: {
    accept: [
      'It’s fine. It’s more than fine, actually. Thank you. I mean it.',
      'Oh, you actually did it. And properly. No, it’s fine, I am just surprised.',
      'Accepted. See, that was not so hard, was it? I will put the kettle on.',
      'Accepted, and I want everyone to know I never doubted you. Out loud.',
    ],
    reject: [
      'No, that is not it. It’s fine. I am fine. Please just do what was asked.',
      'I am not angry. I am just going to need you to try that again. Politely.',
      'That is not what I asked for, and I ask for very little. Try again.',
      'Rejected. Gently. I made a list of what was required and this is none of it.',
    ],
  },
  sofia: {
    accept: [
      'Accepted. And not before time. I was about to start charging interest.',
      'Fine, that works. Do you know how rare this is? Nobody has done what they said since March.',
      'Yes! That is it exactly. I am so shocked I might not bring up the car today.',
      'Accepted. I have checked it against what was ordered. It matches. I have a spreadsheet.',
    ],
    reject: [
      'No. That is not what I asked for. I did the maths and this adds up to nothing.',
      'Rejected. That is not what I ordered. I know exactly what I ordered. I remember everything.',
      'Nope. Try again. I have been let down by better attempts than this.',
      'Rejected. Do you know what that is worth? Nothing. I did the maths while you were sending it.',
    ],
  },
  carol: {
    accept: [
      'Oh, lovely. That is just right. Thank you, sweetheart. Biscuits all round.',
      'Yes, that will do nicely. I did not understand all of it, but it looks very tidy.',
      'Accepted, dear. I will tell my knitting group how well you have done.',
      'That is it exactly. Well done, sweetheart. I knew you could. I told Ben so.',
    ],
    reject: [
      'No, sweetheart, that is not it. I am not sure what it is. But it is not it.',
      'Oh dear. Is this the right one? I do not think so. Have another go, love.',
      'I am sorry, dear, but I asked for something specific. This is something else.',
      'Not this one, sweetheart. I would say so even if I were not holding my glasses.',
    ],
  },
  liam: {
    accept: [
      'Yes! That is great. That is exactly it. I am so relieved. For both of us.',
      'Accepted. And honestly, thank you for making this easy. I hate tension.',
      'Perfect. That is a ten out of ten from me. Was I allowed to say that?',
      'Accepted, obviously. It is exactly right. I checked. Twice. I wanted to be sure.',
    ],
    reject: [
      'Ah. No, sorry. That is not it. I feel bad saying it. But it is not it.',
      'I do not think that is what I asked for. Please do not be cross with me.',
      'Not quite. I am so sorry. Is there a way to reject this nicely? This is me trying.',
      'No, sorry. That is not it. I am sure it took ages and I feel terrible.',
    ],
  },
};

export const APPEAL_GROUNDS: Array<{ id: string; label: string; text: string; sway: number }> = [
  { id: 'biased', label: 'The jury was biased', text: 'Half that jury has eaten my fries. Where is my jury of peers?', sway: 0.35 },
  { id: 'sorry', label: 'I said sorry', text: 'I have apologised. Sincerely. In writing. It had a full stop and everything.', sway: 0.25 },
  { id: 'mercy', label: 'It was my first offence', text: 'The Court will see from my record that I have never done anything like this. Recently.', sway: 0.2 },
  { id: 'everyone', label: 'Everybody does it', text: 'I would ask the Court to consider how many people in this room have done the same. I will wait.', sway: 0.2 },
  { id: 'suffered', label: 'I have suffered enough', text: 'The shame alone has been a punishment. I have thought about this in the shower. Twice.', sway: 0.25 },
  { id: 'evidence', label: 'The evidence was weak', text: 'The evidence would not survive a second look. I invite the Court to take one.', sway: 0.3 },
];

export const COURT = {
  open: [
    'Hear ye. The Court of Small Claims is now in session.',
    'All rise. Or stay seated. The Court is relaxed about posture.',
    'Hear ye. The Court of Small Claims convenes. Please keep sobbing to a minimum.',
    'All rise. The Court was in the middle of something. It is not important. Apparently.',
  ],
  chargeRead: 'The charge is read: {charge}.',
  evidence: 'Exhibit A is presented to the jury.',
  riseAccused: 'The accused will rise.',
  yourPlea: 'You are the accused. How do you answer?',
  yourRebuttal: 'The prosecution may respond.',
  yourVote: 'The jury could use one more. How do you find the accused?',
  deliberating: 'The jury retires to deliberate.',
  verdictSoon: 'Has the jury reached a verdict?',
  guilty: [
    'Guilty. On all counts. Of which there is one.',
    'Guilty. The Court is not surprised.',
    'Guilty. The Court thanks the jury for its time and the accused for the material.',
    'Guilty. The sentence will follow. The Court asks that nobody hug the accused yet.',
  ],
  notguilty: [
    'Not guilty. The accused is free to go. The fries are not.',
    'Not guilty. The Court apologises for the inconvenience. The Court does not mean it.',
    'Not guilty. The Court notes, for the record, that it saw the whole thing. Rules are rules.',
    'Not guilty. The accused is discharged. The charge is filed under grudges, pending.',
  ],
  mistrial: [
    'The jury cannot agree. The Court declares a mistrial. Everyone goes home and pretends this was fine.',
    'Hung jury. The Court has seen enough. Mistrial.',
    'The jury is hung. Mistrial. The Court reminds everyone that this was supposed to be fun.',
    'No verdict. Mistrial. The Court will pretend this afternoon did not happen.',
  ],
  sentencing: 'The Court will now pass sentence.',
  appealDenied: 'The appeal is denied. The Court was, on reflection, too kind the first time.',
  appealOverturned: 'The appeal is allowed. The conviction is quashed. The Plaintiff will pay costs.',
  served: 'Sentence served. The record is updated. The Court is satisfied.',
  contempt: 'That is not what the Court ordered. That is contempt. Try again.',
  overdue: 'This sentence is overdue. The Court is raising an eyebrow.',
  summoned: 'You have been served.',
  dismissed: 'Case closed. Nobody did anything, according to the record.',
  kindness:
    'The Court tries deeds, not people. A charge must be about something somebody did, not something somebody is. Rewrite it and the Court will hear it.',
  resting: 'The Court has heard a lot about {name} lately. {name} gets a rest. Pick somebody else, or give it an hour.',
};

export const RANKS = {
  /** by number of convictions */
  convictions: ['Model Citizen (suspicious)', 'First Offender', 'Repeat Offender', 'Career Criminal', 'Menace to the Group Chat'],
  /** by number of cases filed */
  filings: ['Quiet Bystander', 'Occasional Complainant', 'Serial Plaintiff', 'Ambulance Chaser', 'The Court’s Best Customer'],
  /** by acquittals */
  acquittals: ['', 'Lucky Once', 'Teflon', 'The Unconvictable'],
  /** by grudges held (weight) */
  grudges: ['Lets It Go', 'Remembers Things', 'Keeps a List', 'Grudge Collector', 'The Long Memory'],
  /** by sentences served vs owed */
  served: ['', 'Reformed Character (probationary)', 'Model Prisoner', 'Pays Their Debts'],
  evaded: ['', 'Flight Risk', 'Sentence Dodger', 'Never Seen Again'],
};

export const SUMMONS: Array<{ by: string; chargeId: string; story: string }> = [
  { by: 'priya', chargeId: 'read', story: 'Seen at 2:14 PM. I have the screenshot. I have all the screenshots.' },
  { by: 'dave', chargeId: 'aux', story: 'You hogged the aux all the way home. Sad songs. Forty minutes. I was in that car, mate. My ears.' },
  { by: 'dave', chargeId: 'fries', story: 'You ate my fries. I watched you do it. That is my move. Get your own move.' },
  { by: 'dave', chargeId: 'loud', story: 'You screamed at a game at 2am. I heard it through the wall. I dropped my snack.' },
  { by: 'priya', chargeId: 'late', story: 'You were twenty-two minutes late on the 14th. I checked my watch, my phone and your phone.' },
  { by: 'priya', chargeId: 'cancelled', story: 'You cancelled on the 3rd with ‘something came up’. You posted from a bar at 9:52 PM. I kept it.' },
  { by: 'priya', chargeId: 'typo', story: 'You corrected my typo at 11:07 AM in front of fourteen people. I have the time and the screenshot.' },
  { by: 'priya', chargeId: 'venmo', story: 'You said ‘I will Venmo you’ on the 12th. It is the 30th. I have been counting. Out loud.' },
  { by: 'marcus', chargeId: 'spoiler', story: 'You spoiled the finale and said ‘everybody knows’. I did not know. I was avoiding it so carefully.' },
  { by: 'marcus', chargeId: 'speaker', story: 'You took a call on speaker in the quiet carriage. I was on the call. I heard myself twice.' },
  { by: 'marcus', chargeId: 'catchup', story: 'You said ‘we should catch up’ and never did. I would have chased it up, but I was, you know, in the shower.' },
  { by: 'kojo', chargeId: 'typo', story: 'You corrected my typo in the chat. I put it to you that it was not a typo. It was a choice.' },
  { by: 'kojo', chargeId: 'lol', story: 'I presented three paragraphs of argument. You replied ‘lol’. I move to strike it. All of it.' },
  { by: 'kojo', chargeId: 'read', story: 'You left my nine-paragraph argument on read. ‘Seen’. I object to the word ‘seen’.' },
  { by: 'tash', chargeId: 'spoiler', story: 'You spoiled the finale and said ‘everyone knew’. I did not know. I was the one person who did not know.' },
  { by: 'tash', chargeId: 'catchup', story: 'You said ‘we should catch up’ three times in six months. I have the messages. I have a timeline. String.' },
  { by: 'tash', chargeId: 'bite', story: 'You took a ‘bite to check’. It was a third of the burger. I have measured the remaining two thirds.' },
  { by: 'tash', chargeId: 'shoes', story: 'You put your shoes on my bed. On the pillow side. I have thought about it every day since.' },
  { by: 'yuki', chargeId: 'hoodie', story: 'You are wearing my hoodie.' },
  { by: 'yuki', chargeId: 'lastslice', story: 'You took the last slice.' },
  { by: 'yuki', chargeId: 'umbrella', story: 'My umbrella died in your car.' },
  { by: 'ben', chargeId: 'dishes', story: 'You left dishes ‘to soak’ at mine. That was three weeks ago. They are still soaking. It’s fine.' },
  { by: 'ben', chargeId: 'shoes', story: 'You put your shoes on my bed. On the pillow. I did not say anything. That was me saying something.' },
  { by: 'ben', chargeId: 'loud', story: 'You were loud at mine until 3am. I said it was fine. I have not stopped thinking about it since.' },
  { by: 'ben', chargeId: 'speaker', story: 'You took a call on speaker at my dinner table. I have one rule. It is that one.' },
  { by: 'sofia', chargeId: 'gas', story: 'You have had five lifts in my car and paid for zero of them. I have the log. It is itemised.' },
  { by: 'sofia', chargeId: 'venmo', story: 'You said ‘I will Venmo you’ on the 4th. It is the 29th. I have done the interest. It has interest now.' },
  { by: 'sofia', chargeId: 'otw', story: 'You said ‘on my way’ from the shower. I was outside. I could hear the water from the pavement.' },
  { by: 'carol', chargeId: 'speaker', story: 'You answered your phone at my Sunday table, sweetheart. On speaker. It was your dentist. We all heard.' },
  { by: 'carol', chargeId: 'typo', story: 'You corrected my spelling in front of everyone, sweetheart. I type with one finger. It is a lot of pressure.' },
  { by: 'carol', chargeId: 'read', story: 'You did not answer my message, sweetheart. It says ‘seen’. I asked Ben what that means. I wish I had not.' },
  { by: 'liam', chargeId: 'spoiler', story: 'You spoiled the finale. I told you I had not seen it. I am not upset. I am just using the legal system.' },
  { by: 'liam', chargeId: 'catchup', story: 'You said ‘we should catch up’ and then never did. I have been by my phone. I am always by my phone.' },
  { by: 'liam', chargeId: 'read', story: 'You left me on read. I noticed within a minute, because I reply within a minute. It is a thing about me.' },
];

export const FRIEND_CASES: Array<{ prosecutor: string; defendant: string; chargeId: string; story: string }> = [
  { prosecutor: 'priya', defendant: 'dave', chargeId: 'fries', story: 'He ate my fries and said "there were hardly any left". There were nine.' },
  { prosecutor: 'tash', defendant: 'dave', chargeId: 'fries', story: 'Dave ate my fries while I watched. He maintained eye contact. I have not been the same since.' },
  { prosecutor: 'ben', defendant: 'dave', chargeId: 'cereal', story: 'Dave ate my cereal and put the box back. It was 2% full. The 2% was dust. He does this weekly.' },
  { prosecutor: 'marcus', defendant: 'dave', chargeId: 'cereal', story: 'Dave ate my cereal. I would have stopped him, but I was not home. I am never home. That is the problem.' },
  { prosecutor: 'marcus', defendant: 'dave', chargeId: 'charger', story: 'Dave has had my charger since March. I would have asked for it back, but I was running late. For eight months.' },
  { prosecutor: 'marcus', defendant: 'dave', chargeId: 'lastslice', story: 'Dave took the last slice. I love him, but he took it. He looked at me. He waved.' },
  { prosecutor: 'yuki', defendant: 'dave', chargeId: 'lastslice', story: 'Dave took the last slice.' },
  { prosecutor: 'kojo', defendant: 'dave', chargeId: 'lol', story: 'I sent the accused nine paragraphs of legal argument. He replied ‘lol’. I have defended him for the last time.' },
  { prosecutor: 'dave', defendant: 'kojo', chargeId: 'typo', story: 'Kojo corrected my typo in the chat. Then corrected the correction. Then objected to himself. Great stuff.' },
  { prosecutor: 'dave', defendant: 'marcus', chargeId: 'late', story: 'Marcus was ninety minutes late to his own birthday. He stopped for a snack on the way. I saw the wrapper.' },
  { prosecutor: 'priya', defendant: 'marcus', chargeId: 'otw', story: 'Marcus said ‘on my way’ at 7:02. At 7:05 he posted a photo of a shampoo bottle. I have both.' },
  { prosecutor: 'sofia', defendant: 'marcus', chargeId: 'late', story: 'Marcus kept me waiting forty minutes. In the car. With the engine on. Petrol is not free, Marcus.' },
  { prosecutor: 'carol', defendant: 'marcus', chargeId: 'late', story: 'Marcus was late to Sunday lunch, sweetheart. I kept his plate warm for an hour. The roast gave up.' },
  { prosecutor: 'tash', defendant: 'marcus', chargeId: 'cancelled', story: 'Marcus cancelled on a plan I organised. Then posted from a party. My plan was better and he will never know.' },
  { prosecutor: 'yuki', defendant: 'marcus', chargeId: 'late', story: 'Marcus was late again yesterday.' },
  { prosecutor: 'kojo', defendant: 'marcus', chargeId: 'aux', story: 'The accused hogged the aux for the full journey. Forty minutes of men whispering. I object to all of it.' },
  { prosecutor: 'priya', defendant: 'yuki', chargeId: 'hoodie', story: 'Yuki has my hoodie. I have seen it in eleven photos since January. I have made a chart. It is damning.' },
  { prosecutor: 'kojo', defendant: 'yuki', chargeId: 'read', story: 'Yuki left my nine-paragraph argument on read for six days. Then sent a full stop. I object to both.' },
  { prosecutor: 'dave', defendant: 'yuki', chargeId: 'loud', story: 'Yuki shouted at a game at 2am. It was two words. I heard both of them through the wall.' },
  { prosecutor: 'tash', defendant: 'yuki', chargeId: 'hoodie', story: 'Yuki has had my hoodie for a year. I have been given six words on the matter. I have written them all down.' },
  { prosecutor: 'yuki', defendant: 'kojo', chargeId: 'umbrella', story: 'Kojo killed my umbrella.' },
  { prosecutor: 'yuki', defendant: 'tash', chargeId: 'bite', story: 'Tash bit my burger.' },
  { prosecutor: 'yuki', defendant: 'ben', chargeId: 'lastslice', story: 'Ben took the last slice smiling.' },
  { prosecutor: 'yuki', defendant: 'priya', chargeId: 'typo', story: 'Priya corrected my typo.' },
  { prosecutor: 'priya', defendant: 'kojo', chargeId: 'typo', story: 'Kojo corrected my typo at 9:14 AM. I had already corrected it at 9:13 AM. The record shows this.' },
  { prosecutor: 'priya', defendant: 'tash', chargeId: 'venmo', story: 'Tash said ‘I will Venmo you’ on the 2nd. I have sent eleven reminders. I have kept all eleven.' },
  { prosecutor: 'priya', defendant: 'sofia', chargeId: 'cancelled', story: 'Sofia cancelled the plan at 6:03 PM. The plan was at 6:30. I was already on the bus. I have the ticket.' },
  { prosecutor: 'priya', defendant: 'liam', chargeId: 'read', story: 'Liam read my message at 6:31 PM and replied at 8:02. For Liam that is a lifetime. I counted.' },
  { prosecutor: 'tash', defendant: 'ben', chargeId: 'shoes', story: 'Ben put his shoes on my bed. I have photographed the imprint. I have named the imprint.' },
  { prosecutor: 'tash', defendant: 'liam', chargeId: 'spoiler', story: 'Liam spoiled the finale. My own boyfriend. I had avoided the internet for a week. A week.' },
  { prosecutor: 'tash', defendant: 'kojo', chargeId: 'read', story: 'Kojo left me on read for six hours. Six. Then replied ‘objection’. I am not making this up.' },
  { prosecutor: 'tash', defendant: 'sofia', chargeId: 'cancelled', story: 'Sofia cancelled on me with ‘something came up’. I checked. The something had a DJ.' },
  { prosecutor: 'tash', defendant: 'carol', chargeId: 'read', story: 'Carol left me on read for four days. I have checked four times. It still says ‘seen’. I am shaken.' },
  { prosecutor: 'sofia', defendant: 'dave', chargeId: 'venmo', story: 'Dave said ‘I will Venmo you’ in March. It is October. I have done the interest. It is now a meal out.' },
  { prosecutor: 'sofia', defendant: 'liam', chargeId: 'gas', story: 'Liam has had eight lifts in my car. He is very polite. Politeness does not go in the tank.' },
  { prosecutor: 'sofia', defendant: 'kojo', chargeId: 'gas', story: 'Kojo appealed four of my parking tickets for free. Suspicious. Also, Kojo has never once paid for petrol.' },
  { prosecutor: 'sofia', defendant: 'tash', chargeId: 'gas', story: 'Tash has had twelve lifts and paid for one. I counted. In the car. Alone.' },
  { prosecutor: 'ben', defendant: 'dave', chargeId: 'shoes', story: 'Dave put his shoes on my bed. On the pillow side. I have a diagram and I am not afraid to use it.' },
  { prosecutor: 'ben', defendant: 'kojo', chargeId: 'dishes', story: 'Kojo left dishes to soak and then objected to washing them. On legal grounds. In my kitchen.' },
  { prosecutor: 'ben', defendant: 'tash', chargeId: 'loud', story: 'Tash stayed up until 3am at mine explaining a cold case. Loudly. I had to shush someone in my own home.' },
  { prosecutor: 'ben', defendant: 'tash', chargeId: 'cancelled', story: 'Tash cancelled on mine with ‘something came up’. The something was at hers. I was not invited.' },
  { prosecutor: 'ben', defendant: 'liam', chargeId: 'shoes', story: 'Liam put his shoes on my bed. He apologised six times. I appreciate it. It does not un-put the shoes.' },
  { prosecutor: 'carol', defendant: 'ben', chargeId: 'read', story: 'Ben has not answered my message, sweetheart. It says ‘seen’. He is my grandson. I fed him.' },
  { prosecutor: 'carol', defendant: 'ben', chargeId: 'speaker', story: 'Ben took a call on speaker at my Sunday lunch, sweetheart. I am his grandmother and I will take this to court.' },
  { prosecutor: 'carol', defendant: 'liam', chargeId: 'speaker', story: 'Liam answered his phone at my Sunday table, dear. On speaker. It was about a laptop. For twenty minutes.' },
  { prosecutor: 'marcus', defendant: 'priya', chargeId: 'catchup', story: 'Priya said ‘we should catch up’. Then produced a calendar. For 2023. I was busy. I was very busy.' },
  { prosecutor: 'liam', defendant: 'dave', chargeId: 'spoiler', story: 'Dave spoiled the finale. I had told him not to. I am not upset. I am just noting it in a legal setting.' },
  { prosecutor: 'liam', defendant: 'marcus', chargeId: 'catchup', story: 'Marcus said ‘we should catch up’ twice and never did. I am new. Is that normal? Please advise.' },
  { prosecutor: 'kojo', defendant: 'tash', chargeId: 'loud', story: 'Tash screamed at a video game at 2am. I object. I objected at the time. I am objecting again now.' },
];

export const REBUTTALS: Array<{ id: string; label: string; text: string; sharp: number }> = [
  { id: 'receipts', label: 'I have receipts', text: 'The evidence speaks for itself. So will I. Look at the evidence.', sharp: 0.2 },
  { id: 'lying', label: 'Objection. Lying.', text: 'Objection. That is not what happened and everyone here knows it.', sharp: 0.15 },
  { id: 'nothing', label: 'No further questions', text: 'No further questions. The facts are embarrassing enough.', sharp: 0 },
  { id: 'repeat', label: 'This is not the first time', text: 'The jury should know this is not the first time. Or the second. I stopped counting out of kindness.', sharp: 0.25 },
  { id: 'admitted', label: 'They basically confessed', text: 'That plea was a confession wearing a coat. The jury can see the coat.', sharp: 0.22 },
  { id: 'mercy', label: 'I am being reasonable', text: 'I came here calmly. I brought evidence instead of anger. The jury will note how calm I am.', sharp: 0.1 },
];

export const MY_PLEAS: Array<{ kind: 'guilty' | 'notguilty' | 'nocontest'; label: string; text: string }> = [
  { kind: 'guilty', label: 'Guilty. So what.', text: "Guilty. And honestly? I'd do it again." },
  { kind: 'guilty', label: 'Fine. Guilty.', text: 'Fine, guilty. I regret nothing except getting caught.' },
  { kind: 'notguilty', label: 'Not guilty', text: 'Not guilty. This has been taken out of context.' },
  { kind: 'notguilty', label: 'Not guilty. Prove it.', text: 'Not guilty. If I had done it, I would have done it better, and this was a mess.' },
  { kind: 'nocontest', label: 'No comment', text: 'I plead no contest. Mostly because I cannot remember.' },
];

export const MY_JUROR_LINES: LineBank = {
  guilty: [
    'Guilty. Next.',
    'Guilty. The plea was worse than the deed.',
    'Guilty. That is exactly the sort of thing {def} would do. And did.',
    'Guilty. I slept on it. It got worse overnight.',
    'Guilty. Let us be honest, we were all thinking it. I am just the one saying it.',
    'Guilty. If I let this go, I am setting a precedent. And I am nothing if not consistent.',
    'Guilty. I do not make the rules. I just enforce them with great pleasure.',
    'Guilty. I saw the evidence. I heard the plea. Only one of those was convincing.',
    'Guilty. "{deed}". Read it back. Slowly. That is all I have.',
  ],
  notguilty: [
    'Not guilty. I have been convinced by absolutely nothing.',
    'Not guilty. We have all done it, or something extremely near it.',
    'Not guilty. I am choosing mercy. Mostly because I will want mercy next week.',
    'Not guilty. The evidence is a rumour with a caption.',
    'Not guilty. The prosecution worked hard and I respect that. It is still a no.',
    'Not guilty. Reasonable doubt. I have it. In reasonable amounts.',
    'Not guilty. If this is a crime, then I am due in court next, and I am busy.',
    'Not guilty. I like {def}. No wait, that is not a reason. Not guilty anyway.',
  ],
};

export const PROOF_NAGS: Record<string, string[]> = {
  dave: [
    'Mate. The sentence. Any day now.',
    'I am not nagging. I am asking, cheerfully, with my hand out. The sentence. Please.',
  ],
  priya: [
    'Your sentence was due on the 14th at 6 PM. It is now the 19th. I have made a chart of your silence.',
    'I have checked every day since the deadline. Twice a day. I will keep checking.',
  ],
  marcus: [
    'Hey, so, the sentence? No rush. Well, some rush. It is overdue. But no rush.',
    'I hate to be the one asking, and yet here I am, asking, on time for once.',
  ],
  kojo: [
    'I put it to you that your sentence is overdue. I further put it that I am counting the days.',
    'Objection. The sentence was due. It remains undone. I object to the calendar also.',
  ],
  tash: [
    'Your sentence is overdue. Day six. I have started calling it the cold case. Do not make me reopen it.',
    'Your sentence is overdue. I have told everyone. They are all watching. No pressure. Some pressure.',
  ],
  yuki: [
    'The sentence is late.',
    'You owe me and I remember.',
  ],
  ben: [
    'It’s fine. The sentence is late. I have noticed, quietly, every single day since. But it’s fine.',
    'No rush on the sentence. I have only been waiting since the deadline, next to the snacks I made.',
  ],
  sofia: [
    'Your sentence is overdue. I have calculated what that costs me. It is mostly petrol. Some of it is time.',
    'Overdue. Again. I would send an invoice but I know what happens to those.',
  ],
  carol: [
    'Sweetheart, the nice court said you were to do a thing for me. I have not seen it. Is it in the post?',
    'I do not mean to nag, love, but the computer says you are late and computers never forget.',
  ],
  liam: [
    'Hey! So sorry to ask. The sentence is overdue and I am worried people will think it is my fault. Sorry.',
    'I hate to bring it up, but the app says overdue and I am worried about tiny red labels. Please.',
  ],
};

